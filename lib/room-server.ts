import { env } from 'cloudflare:workers';
import { createGame, transition, type Game, type Action, type Mode } from './game';
import { communityVerdict } from './verdict';
import { roundAnalysis } from './round-analysis';
type Row = {code:string;state:string;host_token:string;guest_token:string|null;version:number;expires_at:number};
function db() { if(!env.DB) throw new Error('Хранилище комнат пока недоступно.'); return env.DB; }
function analysisKey() {
  return env.ARENA_ANALYSIS_ENABLED === 'true' ? env.OPENAI_API_KEY : undefined;
}
export function reply(data: unknown, status=200) { return Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}}); }
async function hash(value:string) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))].map(v=>v.toString(16).padStart(2,'0')).join(''); }
async function seat(req:Request,row:Row) {
  const bearer = req.headers.get('authorization')?.replace(/^Bearer /,'') ?? '';
  if (!bearer || bearer.length>200) return null;
  const digest = await hash(bearer);
  return digest===row.host_token ? 0 : digest===row.guest_token ? 1 : -1;
}
const token = () => crypto.randomUUID()+crypto.randomUUID();
export async function readBody(req:Request) {
  const origin=req.headers.get('origin'); if(origin && origin!==new URL(req.url).origin) throw new Error('Запрос с другого сайта запрещён.');
  const text=await req.text(); if(text.length>4096) throw new Error('Слишком большой запрос.');
  return JSON.parse(text);
}
function view(row:Row, actor:number) {
  const g=JSON.parse(row.state) as Game;
  const { used, openingRotation, duelScores, ...visible }=g;
  const latest=g.history.at(-1);
  const fights=g.mode==='chaos'||g.mode==='universe';
  return {code:row.code,version:row.version,actor,expiresAt:row.expires_at,serverNow:Date.now(),game:visible,verdict: (fights && g.phase==='reveal' && latest) ? communityVerdict(...latest.cards):null,
    analysisEnabled: fights && Boolean(analysisKey()),historyVerdicts: fights && g.phase==='finished' ? g.history.map(r=>communityVerdict(...r.cards)):[]};
}
export async function newRoom(req:Request) {
  try {
    const body=await readBody(req); const state=createGame(body.name,body.mode as Mode); const secret=token();
    const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const code=[...crypto.getRandomValues(new Uint8Array(8))].map(v=>alphabet[v%alphabet.length]).join('');
    const row:Row={code,state:JSON.stringify(state),host_token:await hash(secret),guest_token:null,version:0,expires_at:Date.now()+48*3600000};
    await db().prepare('INSERT INTO rooms (code,state,host_token,guest_token,version,expires_at) VALUES (?,?,?,?,?,?)').bind(row.code,row.state,row.host_token,null,0,row.expires_at).run();
    return reply({...view(row,0),token:secret},201);
  } catch(e) { return reply({error:e instanceof Error?e.message:'Не удалось создать комнату.'},400); }
}
export async function roomRequest(req:Request,code:string) {
  try {
    if(!/^[A-Z2-9]{8}$/.test(code)) return reply({error:'Проверьте код комнаты: 8 символов.'},400);
    const row=await db().prepare('SELECT * FROM rooms WHERE code=?').bind(code).first<Row>();
    if(!row || row.expires_at<Date.now()) return reply({error:'Комната не найдена или её срок истёк. Создайте новую.'},404);
    const body=req.method==='POST'?await readBody(req):null;
    if(body?.type==='join') {
      const state=transition(JSON.parse(row.state),1,{type:'join',name:body.name}); const secret=token(); const digest=await hash(secret);
      const update=await db().prepare('UPDATE rooms SET state=?,guest_token=?,version=version+1 WHERE code=? AND version=? AND guest_token IS NULL').bind(JSON.stringify(state),digest,code,row.version).run();
      if(!update.meta.changes) return reply({error:'Другой игрок уже занял место.'},409);
      return reply({...view({...row,state:JSON.stringify(state),guest_token:digest,version:row.version+1},1),token:secret});
    }
    const actor=await seat(req,row);
    if(actor===null) return reply({error:'Для этой комнаты нужно присоединиться как игрок.'},401);
    if(actor<0) return reply({error:'Вы не участник этой комнаты.'},403);
    if(req.method==='GET') return reply(view(row,actor));
    if(body.version!==row.version) return reply({error:'Состояние обновилось. Повторите действие.'},409);
    const next=transition(JSON.parse(row.state),actor,body as Action);
    const result=await db().prepare('UPDATE rooms SET state=?,version=version+1 WHERE code=? AND version=?').bind(JSON.stringify(next),code,row.version).run();
    if(!result.meta.changes) return reply({error:'Соперник уже сделал ход. Повторите действие.'},409);
    return reply(view({...row,state:JSON.stringify(next),version:row.version+1},actor));
  } catch(e) { return reply({error:e instanceof Error?e.message:'Не удалось выполнить ход.'},400); }
}

export async function analysisRequest(req:Request,code:string) {
  try {
    if (!/^[A-Z2-9]{8}$/.test(code)) return reply({error:'Неверный код комнаты.'},400);
    const body = await readBody(req);
    if (!Number.isInteger(body?.round) || body.round<1 || body.round>5) return reply({error:'Неверный номер раунда.'},400);
    const database = db();
    const room = await database.prepare('SELECT * FROM rooms WHERE code=?').bind(code).first<Row>();
    if (!room || room.expires_at<Date.now()) return reply({error:'Комната недоступна.'},404);
    const actor = await seat(req,room);
    if (actor===null || actor<0) return reply({error:'Нужно войти в комнату.'},actor===null?401:403);
    const game = JSON.parse(room.state) as Game;
    if (game.mode === 'draft') return reply({status:'disabled'});
    const match = game.history[body.round-1];
    if (!match) return reply({error:'Сначала согласуйте победителя раунда.'},409);
    if(game.mode==='openings') return reply({status:'disabled'});
    const limit = Number(env.ARENA_ANALYSIS_DAILY_LIMIT ?? '15');
    return reply(await roundAnalysis(database,match.cards,analysisKey(),limit));
  } catch {
    return reply({status:'unavailable'});
  }
}
