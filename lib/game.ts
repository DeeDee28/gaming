import { allCards, universes, type UniverseId } from '../data/universes';
import { openingById, openingIds } from '../data/openings';
import { playbackPosition, type ListenCommand, type Playback } from './opening-playback';
export type Mode = 'chaos' | 'universe' | 'openings';
export type Phase = 'waiting' | 'choose' | 'draw' | 'debate' | 'reveal' | 'finished';
export type Player = { name: string; universe: UniverseId | null; discarded: boolean };
export type Round = { cards: [string, string]; winner: number };
export type Game = { mode: Mode; phase: Phase; players: [Player, Player | null]; round: number; turn: number; cards: [string | null, string | null]; scores: [number,number]; votes: [number | null,number | null]; ready: [boolean,boolean]; history: Round[]; used: [string[],string[]]; options: [UniverseId[],UniverseId[]]; playback?:Playback|null };
export type Action = { type: 'join' | 'start' | 'choose' | 'draw' | 'discard' | 'vote' | 'ready' | 'rematch' | 'listen'; name?: string; universe?: UniverseId; winner?: number; card?:string; command?:ListenCommand };
export function shuffle<T>(input: readonly T[]): T[] {
  const a = [...input];
  for (let i=a.length-1; i>0; i--) { const n = crypto.getRandomValues(new Uint32Array(1))[0]; const j = n % (i+1); [a[i],a[j]]=[a[j],a[i]]; }
  return a;
}
export function cleanName(name: unknown): string {
  if (typeof name !== 'string') throw new Error('Введите имя игрока.');
  const s = name.trim().replace(/[\u0000-\u001f\u007f]/g, '').slice(0,24);
  if (!s) throw new Error('Введите имя игрока.');
  return s;
}
export function createGame(name: string, mode: Mode): Game {
  if (mode !== 'chaos' && mode !== 'universe' && mode !== 'openings') throw new Error('Неизвестный режим.');
  return { mode, phase: 'waiting', players: [{name:cleanName(name),universe:null,discarded:false},null], round:1,turn:0,cards:[null,null],scores:[0,0],votes:[null,null],ready:[false,false],history:[],used:[[],[]],options:[shuffle(universes.map(u=>u.id)).slice(0,5),shuffle(universes.map(u=>u.id)).slice(0,5)] };
}
function draw(g: Game, actor: number): string {
  const universe = g.players[actor]?.universe;
  const pool = g.mode==='openings' ? openingIds : g.mode==='chaos' ? allCards : universes.find(u=>u.id===universe)?.cards ?? [];
  const used = g.mode==='universe' ? g.used[actor] : g.used.flat();
  const available = pool.filter(id=>!used.includes(id));
  if (!available.length) throw new Error('В колоде закончились карты.');
  const card = shuffle(available)[0]; g.used[actor].push(card); return card;
}
export function transition(state: Game, actor: number, action: Action, now = Date.now()): Game {
  if (actor !== 0 && actor !== 1) throw new Error('Это действие доступно только игрокам.');
  const g = structuredClone(state);
  if(action.type==='join') {
    if(actor!==1 || g.phase!=='waiting' || g.players[1]) throw new Error('В комнате уже два игрока.');
    g.players[1]={name:cleanName(action.name),universe:null,discarded:false}; return g;
  }
  if(!g.players[actor]) throw new Error('Сначала присоединитесь к игре.');
  if(action.type==='listen') {
    const opening = action.card && openingById.get(action.card);
    if(g.mode!=='openings' || !['draw','debate','reveal'].includes(g.phase) || !opening || !g.cards.includes(opening.id)) throw new Error('Выберите опенинг из текущего раунда.');
    const current = g.playback?.card===opening.id ? g.playback : null;
    if(action.command==='pause') {
      if(!current || current.startsAt===null) throw new Error('Этот опенинг сейчас не проигрывается.');
      g.playback={...current,position:Math.min(opening.durationSeconds,playbackPosition(current,now)),startsAt:null,by:actor};
    } else if(action.command==='play' || action.command==='restart') {
      const position=current ? playbackPosition(current,now) : 0;
      if(action.command==='play' && current?.startsAt!=null && position<opening.durationSeconds) return g;
      g.playback={card:opening.id,position:action.command==='restart'||position>=opening.durationSeconds?0:position,startsAt:now+1200,by:actor};
    } else throw new Error('Неизвестная команда воспроизведения.');
    return g;
  }
  if(action.type==='start') {
    if(actor!==0 || g.phase!=='waiting' || !g.players[1]) throw new Error('Начать может создатель комнаты, когда оба игрока присоединятся.');
    g.phase=g.mode==='universe'?'choose':'draw'; return g;
  }
  if(action.type==='choose') {
    if(g.phase!=='choose' || !action.universe || !g.options[actor].includes(action.universe)) throw new Error('Выберите доступную вселенную.');
    if(g.players[actor]!.universe) throw new Error('Вселенная уже выбрана.');
    g.players[actor]!.universe=action.universe;
    if(g.players.every(p=>p?.universe)) g.phase='draw'; return g;
  }
  if(action.type==='draw') {
    if(g.phase!=='draw' || g.turn!==actor || g.cards[actor]) throw new Error('Сейчас очередь другого игрока.');
    g.cards[actor]=draw(g,actor); g.turn=1-actor;
    if(g.cards.every(Boolean)) g.phase='debate'; return g;
  }
  if(action.type==='discard') {
    if(!['draw','debate'].includes(g.phase) || !g.cards[actor] || g.players[actor]!.discarded || g.votes.some(v=>v!==null)) throw new Error('Заменить карту можно один раз за матч, до голосования.');
    if(g.playback?.card===g.cards[actor]) g.playback=null;
    g.cards[actor]=draw(g,actor); g.players[actor]!.discarded=true; return g;
  }
  if(action.type==='vote') {
    if(g.phase!=='debate' || (action.winner!==0 && action.winner!==1)) throw new Error('Сначала вытяните обе карты.');
    g.votes[actor]=action.winner;
    if(g.votes[0]!==null && g.votes[0]===g.votes[1]) {
      g.scores[action.winner]++; g.history.push({cards:g.cards as [string,string],winner:action.winner});
      g.phase='reveal'; g.ready=[false,false];
    } return g;
  }
  if(action.type==='ready') {
    if(g.phase!=='reveal') throw new Error('Сначала завершите обсуждение.');
    g.ready[actor]=true;
    if(g.ready.every(Boolean)) {
      if(g.mode==='openings') g.playback=null;
      if(g.round===5) { g.phase='finished'; g.ready=[false,false]; }
      else { g.round++; g.phase='draw'; g.cards=[null,null]; g.votes=[null,null]; g.ready=[false,false]; g.turn=(g.round-1)%2; }
    } return g;
  }
  if(action.type==='rematch') {
    if(g.phase!=='finished') throw new Error('Сначала завершите матч.');
    g.ready[actor]=true;
    if(g.ready.every(Boolean)) { const fresh=createGame(g.players[0].name,g.mode); fresh.players[1]={name:g.players[1]!.name,universe:null,discarded:false}; fresh.phase=g.mode==='universe'?'choose':'draw'; return fresh; }
    return g;
  }
  throw new Error('Неизвестное действие.');
}
