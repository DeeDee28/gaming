'use client';

import { useState } from 'react';
import { Check, Blocks, Layers3, Music2, RotateCcw, Scale, Shuffle, Trophy } from 'lucide-react';
import type { Action, PublicGame, Mode, Round } from '../lib/game';

export const matchModes={
  chaos:{label:'Мультивселенная',icon:Shuffle},
  universe:{label:'Битва вселенных',icon:Layers3},
  openings:{label:'Битва опенингов',icon:Music2},
  draft:{label:'Собери бойца',icon:Blocks},
} satisfies Record<Mode,{label:string;icon:typeof Shuffle}>;

export function NextMatchControls({game,actor,disabled,act}:{
  game:PublicGame;actor:number;disabled:boolean;act:(action:Action)=>void;
}) {
  const [expanded,setExpanded]=useState(false);
  const choices=game.nextMode??game.ready.map(ready=>ready?game.mode:null);
  const mine=choices[actor];
  const theirs=choices[1-actor];

  return <div className="next-match-controls">
    <button className="button primary" disabled={disabled||mine===game.mode} onClick={()=>act({type:'rematch'})}>
      <RotateCcw size={18}/> Реванш
    </button>
    <button className="button secondary" aria-expanded={expanded} aria-controls="next-match-modes" onClick={()=>setExpanded(!expanded)}>
      <Layers3 size={18}/> Выбрать режим
    </button>
    <div id="next-match-modes" className="next-match-modes" role="group" aria-label="Режим следующего матча" hidden={!expanded}>
      {(Object.keys(matchModes) as Mode[]).map(mode=>{
        const {label,icon:Icon}=matchModes[mode];
        return <button key={mode} className={`button ${mine===mode?'voted':'secondary'}`} aria-pressed={mine===mode}
          disabled={disabled} onClick={()=>act({type:'change-mode',mode})}>
          {mine===mode?<Check size={17}/>:<Icon size={17}/>} {label}
        </button>;
      })}
    </div>
    <div className="next-match-status" role="status">
      {mine&&<p>Твой выбор — {matchModes[mine].label}.</p>}
      {theirs&&<p>Соперник выбрал «{matchModes[theirs].label}» и ждёт тебя.</p>}
      {mine&&!theirs&&<p>Ждём выбора соперника.</p>}
      {expanded&&!mine&&!theirs&&<p>Матч начнётся, когда вы выберете один режим.</p>}
    </div>
  </div>;
}

export function RoundVotes({game,actor,disabled,act}:{
  game:PublicGame;actor:number;disabled:boolean;act:(action:Action)=>void;
}) {
  const draft = game.mode === 'draft';
  const myVote=game.votes[actor];
  const theirVote=game.votes[1-actor];
  const status=theirVote!==null
    ? myVote!==null?'Соперник проголосовал. Ваши решения различаются.':'Соперник сделал выбор и ждёт тебя.'
    : myVote!==null?'Твой выбор принят. Ждём соперника.':'Очко засчитается, когда ваши решения совпадут.';

  return <section className="decision-panel round-votes">
    <div><span className="eyebrow">ДОГОВОРИЛИСЬ?</span><h2>{draft ? 'Чей боец победит?' : 'Кому достаётся этот раунд?'}</h2><p role="status">{status}</p></div>
    <div className="vote-actions">
      {([0,1] as const).map(seat=><button key={seat}
        className={`button ${myVote===seat?'voted':'secondary'} vote-${seat}`} disabled={disabled} aria-pressed={myVote===seat}
        onClick={()=>act({type:'vote',winner:seat})}>
        {myVote===seat?<Check size={18}/>:<Trophy size={18}/>} Победил {game.players[seat]!.name}
      </button>)}
      {!draft && <><button className={`button arena-vote ${myVote==='both'?'voted':'secondary'}`} disabled={disabled} aria-pressed={myVote==='both'}
        onClick={()=>act({type:'vote',winner:'both'})}>
        {myVote==='both'?<Check size={18}/>:<Scale size={18}/>} Оба хороши — решает арена
      </button>
      <small>Выберите этот вариант вдвоём, чтобы применить разбор.</small></>}
    </div>
  </section>;
}

export function RoundResult({round,winnerName}:{round:Round;winnerName:string}) {
  return <div className="your-verdict"><Trophy size={25}/><div>
    <small>{round.decision==='vocals'?'ВОКАЛЬНАЯ ДУЭЛЬ':round.decision?'РЕШЕНИЕ АРЕНЫ':'ВАШЕ РЕШЕНИЕ'}</small>
    <h2>{winnerName} <span>+1</span></h2>
    <p>{round.decisionNote??'Вы согласовали победителя.'}</p>
  </div></div>;
}
