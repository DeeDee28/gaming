import { allCards, universes, type UniverseId } from '../data/universes';
import { compareOpenings, openingById, openingComparisonReasons } from '../data/openings';
import { drawOpening, type OpeningRotation } from './opening-draw';
import { playbackPosition, type ListenCommand, type Playback } from './opening-playback';
import { communityVerdict } from './verdict';
import { scoreVocalTake, type VocalTake } from './vocal-score';
import { draftAdvice } from './draft-advice';
import { slots, type Build, type Slot } from '../data/slots';
export type Mode = 'draft' | 'chaos' | 'universe' | 'openings';
export type Phase = 'waiting' | 'choose' | 'draw' | 'debate' | 'reveal' | 'finished';
export type Player = { name: string; universe: UniverseId | null; discarded: boolean };
type Vote = 0 | 1 | 'both';
export type Round = { cards: [string, string]; winner: 0|1; decision?:'analysis'|'draw'|'vocals'; decisionNote?:string; similarity?:[number,number] };
export type VocalDuel = {
  id: string;
  challenger: 0 | 1;
  status: 'offered' | 'singing';
  submitted: [boolean, boolean];
  tie?: number;
};
export type Game = { draftAdvice?: string; builds?: [Build, Build]; mode: Mode; phase: Phase; players: [Player, Player | null]; round: number; turn: number; cards: [string | null, string | null]; scores: [number,number]; votes: [Vote | null,Vote | null]; ready: [boolean,boolean]; history: Round[]; used: [string[],string[]]; options: [UniverseId[],UniverseId[]]; playback?:Playback|null; nextMode?:[Mode|null,Mode|null]; openingRotation?: OpeningRotation; duel?: VocalDuel; duelScores?: [number|null,number|null] };
export type PublicGame = Omit<Game, 'used' | 'openingRotation' | 'duelScores'>;
export type Action = { slot?: Slot; type: 'draft-advice' | 'assign' | 'join' | 'start' | 'choose' | 'draw' | 'discard' | 'vote' | 'ready' | 'rematch' | 'change-mode' | 'listen' | 'challenge' | 'accept-duel' | 'cancel-duel' | 'sing'; name?: string; universe?: UniverseId; winner?: number | 'both'; card?:string; command?:ListenCommand; position?:number; mode?:Mode; duelId?:string; take?:VocalTake };

function isMode(mode: unknown): mode is Mode {
  return mode==='draft' || mode==='chaos' || mode==='universe' || mode==='openings';
}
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
  if (!isMode(mode)) throw new Error('Неизвестный режим.');
  return { mode, ...(mode==='draft' ? { builds: [{}, {}] as [Build, Build] } : {}), phase: 'waiting', players: [{name:cleanName(name),universe:null,discarded:false},null], round:1,turn:0,cards:[null,null],scores:[0,0],votes:[null,null],ready:[false,false],history:[],used:[[],[]],options:[shuffle(universes.map(u=>u.id)).slice(0,5),shuffle(universes.map(u=>u.id)).slice(0,5)] };
}
function draw(g: Game, actor: number): string {
  if(g.mode==='openings') {
    const { id, rotation } = drawOpening(g.openingRotation, g.used.flat(), g.cards[1-actor]);
    g.openingRotation = rotation;
    g.used[actor].push(id);
    return id;
  }
  const universe = g.players[actor]?.universe;
  const pool = (g.mode==='chaos' || g.mode==='draft') ? allCards : universes.find(u=>u.id===universe)?.cards ?? [];
  const used = g.mode==='universe' ? g.used[actor] : g.used.flat();
  const available = pool.filter(id=>!used.includes(id));
  if (!available.length) throw new Error('В колоде закончились карты.');
  const card = shuffle(available)[0]; g.used[actor].push(card); return card;
}

function decideFromAnalysis(mode:Mode,cards:[string,string]):Round {
  if(mode==='openings') {
    const result=compareOpenings(openingById.get(cards[0])!,openingById.get(cards[1])!);
    if(result) return {cards,winner:result.winner,decision:'analysis',decisionNote:openingComparisonReasons[result.reason]};
  } else {
    const favorite=communityVerdict(...cards).winner;
    const index=cards.indexOf(favorite??'');
    if(index===0||index===1) return {cards,winner:index,decision:'analysis',decisionNote:'Арена присудила очко фавориту из разбора бойцов.'};
  }
  const winner=crypto.getRandomValues(new Uint8Array(1))[0]%2===0?0:1;
  return {cards,winner,decision:'draw',decisionNote:'Разбор не выделил фаворита. Очко определил жребий.'};
}

function awardRound(game: Game, round: Round) {
  game.scores[round.winner]++;
  game.history.push(round);
  game.phase = 'reveal';
  game.ready = [false, false];
  delete game.duel;
  delete game.duelScores;
  return game;
}

function vocalAction(game: Game, actor: 0 | 1, action: Action) {
  if (game.mode !== 'openings' || game.phase !== 'debate' || !game.cards.every(Boolean)) {
    throw new Error('Для дуэли нужны оба опенинга текущего раунда.');
  }
  const duel = game.duel;
  if (action.type === 'challenge') {
    if (duel) throw new Error('Вызов уже отправлен.');
    game.duel = { id: crypto.randomUUID(), challenger: actor, status: 'offered', submitted: [false, false] };
    return game;
  }
  if (!duel || action.duelId !== duel.id) throw new Error('Эта дуэль уже завершена.');
  if (action.type === 'cancel-duel') {
    delete game.duel;
    delete game.duelScores;
    return game;
  }
  if (action.type === 'accept-duel') {
    if (duel.status !== 'offered' || actor === duel.challenger) throw new Error('Принять вызов может только соперник.');
    duel.status = 'singing';
    game.votes = [null, null];
    game.playback = null;
    game.duelScores = [null, null];
    return game;
  }
  if (duel.status !== 'singing' || !game.duelScores || duel.submitted[actor] ||
      action.card !== game.cards[actor] || !action.take) {
    throw new Error('Эта попытка недоступна. Проверь свой опенинг.');
  }
  game.duelScores[actor] = scoreVocalTake(action.take);
  duel.submitted[actor] = true;
  const [left, right] = game.duelScores;
  if (left === null || right === null) return game;
  if (left === right) {
    game.duel = { ...duel, id: crypto.randomUUID(), submitted: [false, false], tie: left };
    game.duelScores = [null, null];
    return game;
  }
  return awardRound(game, {
    cards: game.cards as [string,string], winner: left > right ? 0 : 1,
    decision: 'vocals', similarity: [left, right], decisionNote: 'Точнее повторил мелодию и ритм своего припева.',
  });
}

function draftAction(game: Game, actor: 0 | 1, action: Action): Game {
  const builds = game.builds!;
  if (action.type === 'draft-advice') {
    if (game.phase !== 'debate' || !builds.every(build => slots.every(slot => build[slot]))) {
      throw new Error('Сначала соберите обоих бойцов.');
    }
    game.draftAdvice ??= draftAdvice(builds, [game.players[0].name, game.players[1]!.name]);
    return game;
  }
  if (game.phase === 'debate' && action.type === 'vote') {
    const winner = action.winner;
    if (winner !== 0 && winner !== 1) throw new Error('Выберите одного из двух игроков.');
    game.votes[actor] = winner;
    if (game.votes[1 - actor] === winner) {
      game.scores[winner] = 1;
      game.phase = 'finished';
    }
    return game;
  }
  if (game.phase !== 'draw' || game.turn !== actor) throw new Error('Сейчас нельзя сделать этот ход.');
  const card = game.cards[actor];
  if (action.type === 'draw' && !card) {
    game.cards[actor] = draw(game, actor);
    return game;
  }
  if (!card || action.card !== card) throw new Error('Проверьте текущую карту.');
  if (action.type === 'discard' && !game.players[actor]!.discarded) {
    game.cards[actor] = draw(game, actor);
    game.players[actor]!.discarded = true;
    return game;
  }
  const slot = action.slot;
  if (action.type !== 'assign' || !slot || !slots.includes(slot) || builds[actor][slot]) {
    throw new Error('Выберите свободный слот.');
  }
  builds[actor][slot] = card;
  game.cards[actor] = null;
  game.turn = 1 - actor;
  if (builds.every(build => slots.every(key => build[key]))) game.phase = 'debate';
  return game;
}

export function transition(state: Game, actor: number, action: Action, now = Date.now()): Game {
  if (actor !== 0 && actor !== 1) throw new Error('Это действие доступно только игрокам.');
  const g = structuredClone(state);
  if(action.type==='join') {
    if(actor!==1 || g.phase!=='waiting' || g.players[1]) throw new Error('В комнате уже два игрока.');
    g.players[1]={name:cleanName(action.name),universe:null,discarded:false}; return g;
  }
  if(!g.players[actor]) throw new Error('Сначала присоединитесь к игре.');
  if (action.type === 'challenge' || action.type === 'accept-duel' || action.type === 'cancel-duel' || action.type === 'sing') {
    return vocalAction(g, actor, action);
  }
  if (g.duel?.status === 'singing') throw new Error('Сначала завершите дуэль или вернитесь к голосованию.');
  if(action.type==='listen') {
    const opening = action.card && openingById.get(action.card);
    if(g.mode!=='openings' || !['draw','debate','reveal'].includes(g.phase) || !opening || !g.cards.includes(opening.id)) throw new Error('Выберите опенинг из текущего раунда.');
    const current = g.playback?.card===opening.id ? g.playback : null;
    if(action.command==='pause') {
      if(!current || current.startsAt===null) throw new Error('Этот опенинг сейчас не проигрывается.');
      g.playback={...current,position:Math.min(opening.durationSeconds,playbackPosition(current,now)),startsAt:null,by:actor};
    } else if(action.command==='seek') {
      if(!current||typeof action.position!=='number'||!Number.isFinite(action.position)) throw new Error('Нельзя перемотать этот опенинг.');
      const position=Math.max(0,Math.min(opening.durationSeconds,action.position));
      const playing=current.startsAt!==null&&playbackPosition(current,now)<opening.durationSeconds&&position<opening.durationSeconds;
      g.playback={...current,position,startsAt:playing?now+1200:null,by:actor};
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
  if (g.mode === 'draft' && action.type !== 'rematch' && action.type !== 'change-mode') {
    return draftAction(g, actor, action);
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
    if(!['draw','debate'].includes(g.phase) || !g.cards[actor] || g.players[actor]!.discarded) throw new Error('Заменить карту можно один раз за матч, до присуждения очка.');
    if(g.playback?.card===g.cards[actor]) g.playback=null;
    delete g.duel;
    g.cards[actor]=draw(g,actor); g.players[actor]!.discarded=true; g.votes=[null,null]; return g;
  }
  if(action.type==='vote') {
    if(g.phase!=='debate' || (action.winner!==0 && action.winner!==1 && action.winner!=='both')) throw new Error('Сначала вытяните обе карты.');
    g.votes[actor]=action.winner;
    if(g.votes[0]!==null && g.votes[0]===g.votes[1]) {
      const cards=g.cards as [string,string];
      const round:Round=action.winner==='both'?decideFromAnalysis(g.mode,cards):{cards,winner:action.winner};
      return awardRound(g, round);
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
  if(action.type==='rematch' || action.type==='change-mode') {
    if(g.phase!=='finished') throw new Error('Сначала завершите матч.');
    const mode=action.type==='rematch'?g.mode:action.mode;
    if(!isMode(mode)) throw new Error('Неизвестный режим.');
    const choices=g.nextMode??[g.ready[0]?g.mode:null,g.ready[1]?g.mode:null];
    choices[actor]=mode;
    g.nextMode=choices;
    g.ready[actor]=true;
    if(choices[0]!==choices[1]) return g;
    const fresh=createGame(g.players[0].name,mode);
    fresh.players[1]={name:g.players[1]!.name,universe:null,discarded:false};
    fresh.phase=mode==='universe'?'choose':'draw';
    if(g.openingRotation) fresh.openingRotation=g.openingRotation;
    else if(g.mode==='openings') {
      const played=g.used.flat();
      fresh.openingRotation={seen:played,recent:played};
    }
    return fresh;
  }
  throw new Error('Неизвестное действие.');
}
