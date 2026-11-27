import type { AnalysisState, RoundAnalysis } from './analysis-types';
import { catalogRevision, model, parseAnalysis, requestModel } from './openai-analysis';

const pollInterval = 4000;
const lease = 25000;
const timeout = 150000;
const week = 7*24*60*60*1000;
const unavailable = { status:'unavailable' } as const;

type Row = {
  status: 'pending' | 'ready' | 'unavailable' | 'limit';
  response_id: string | null;
  report: string | null;
  started_at: number;
  next_poll_at: number;
  expires_at: number;
};

export async function roundAnalysis(db:D1Database,cards:[string,string],apiKey:string|undefined,limit:number):Promise<AnalysisState> {
  if (cards[0]===cards[1]) return {status:'mirror'};
  if (!apiKey) return {status:'disabled'};
  const ids:[string,string] = cards[0]<cards[1] ? cards : [cards[1],cards[0]];
  const cacheKey = [catalogRevision,model,...ids].join(':');
  const now = Date.now();
  const pending:AnalysisState = {status:'pending',retryAfter:pollInterval};
  const row = await db.prepare('SELECT * FROM round_analyses WHERE key=?').bind(cacheKey).first<Row>();
  let started = now;
  let responseId: string | null = null;

  if (row && row.expires_at>now) {
    if (row.status==='ready' && row.report) return {status:'ready',analysis:JSON.parse(row.report) as RoundAnalysis};
    if (row.status==='unavailable' || row.status==='limit') return {status:row.status};
    if (row.next_poll_at>now) return pending;
    // Claim polling before contacting the provider. Both players see the same row.
    const claimed = await db.prepare('UPDATE round_analyses SET next_poll_at=? WHERE key=? AND status=? AND next_poll_at=? AND started_at=?')
      .bind(now+lease,cacheKey,'pending',row.next_poll_at,row.started_at).run();
    if (!claimed.meta.changes) return pending;
    started = row.started_at;
    responseId = row.response_id;
  } else {
    const claimed = await db.prepare(`INSERT INTO round_analyses (key,status,started_at,next_poll_at,expires_at) VALUES (?,'pending',?,?,?)
      ON CONFLICT(key) DO UPDATE SET status='pending',response_id=NULL,report=NULL,started_at=excluded.started_at,next_poll_at=excluded.next_poll_at,expires_at=excluded.expires_at
      WHERE round_analyses.expires_at <= excluded.started_at`)
      .bind(cacheKey,now,now+lease,now+timeout+lease).run();
    if (!claimed.meta.changes) return pending;
  }

  function finish(status:Row['status'],expiresAt:number,report?:RoundAnalysis) {
    return db.prepare('UPDATE round_analyses SET status=?,report=?,response_id=NULL,expires_at=? WHERE key=? AND started_at=?')
      .bind(status,report?JSON.stringify(report):null,expiresAt,cacheKey,started).run();
  }

  try {
    if (!responseId && started!==now || now-started>timeout) {
      // A timed out start may already have been billed, so avoid automatic resubmission.
      await finish('unavailable',now+3600000);
      return unavailable;
    }
    if (!responseId) {
      const day = new Date(now).toISOString().slice(0,10);
      const cap = Number.isInteger(limit) ? Math.min(Math.max(limit,0),100) : 15;
      const quota = await db.prepare(`INSERT INTO analysis_quota (day,used) SELECT ?,1 WHERE ?>0
        ON CONFLICT(day) DO UPDATE SET used=used+1 WHERE used<?`).bind(day,cap,cap).run();
      if (!quota.meta.changes) {
        await finish('limit',Date.parse(day+'T00:00:00Z')+86400000);
        return {status:'limit'};
      }
    }
    const response = await requestModel(apiKey,ids,responseId);
    if (response.status==='queued' || response.status==='in_progress') {
      if (!/^resp_[A-Za-z0-9_-]+$/.test(response.id)) throw new Error('Missing response identifier');
      await db.prepare('UPDATE round_analyses SET response_id=?,next_poll_at=? WHERE key=? AND started_at=?')
        .bind(response.id,Date.now()+pollInterval,cacheKey,started).run();
      return pending;
    }
    const analysis = parseAnalysis(response,ids,Date.now());
    await finish('ready',Date.now()+week,analysis);
    return {status:'ready',analysis};
  } catch (error) {
    // Keep provider errors and credentials out of the browser.
    console.warn('Arena analysis failed',error instanceof Error && error.message.match(/^OpenAI API HTTP \d+$/)?.[0] || 'request or report validation');
    await finish('unavailable',Date.now()+3600000);
    return unavailable;
  }
}
