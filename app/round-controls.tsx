'use client';

import { Check, Scale, Trophy } from 'lucide-react';
import type { Action, Game, Round } from '../lib/game';

export function RoundVotes({game,actor,disabled,act}:{
  game:Omit<Game,'used'>;actor:number;disabled:boolean;act:(action:Action)=>void;
}) {
  const myVote=game.votes[actor];
  const theirVote=game.votes[1-actor];
  const status=theirVote!==null
    ? myVote!==null?'Соперник проголосовал. Ваши решения различаются.':'Соперник сделал выбор и ждёт тебя.'
    : myVote!==null?'Твой выбор принят. Ждём соперника.':'Очко засчитается, когда ваши решения совпадут.';

  return <section className="decision-panel round-votes">
    <div><span className="eyebrow">ДОГОВОРИЛИСЬ?</span><h2>Кому достаётся этот раунд?</h2><p role="status">{status}</p></div>
    <div className="vote-actions">
      {([0,1] as const).map(seat=><button key={seat}
        className={`button ${myVote===seat?'voted':'secondary'} vote-${seat}`} disabled={disabled} aria-pressed={myVote===seat}
        onClick={()=>act({type:'vote',winner:seat})}>
        {myVote===seat?<Check size={18}/>:<Trophy size={18}/>} Победил {game.players[seat]!.name}
      </button>)}
      <button className={`button arena-vote ${myVote==='both'?'voted':'secondary'}`} disabled={disabled} aria-pressed={myVote==='both'}
        onClick={()=>act({type:'vote',winner:'both'})}>
        {myVote==='both'?<Check size={18}/>:<Scale size={18}/>} Оба хороши — решает арена
      </button>
      <small>Выберите этот вариант вдвоём, чтобы применить разбор.</small>
    </div>
  </section>;
}

export function RoundResult({round,winnerName}:{round:Round;winnerName:string}) {
  return <div className="your-verdict"><Trophy size={25}/><div>
    <small>{round.decision?'РЕШЕНИЕ АРЕНЫ':'ВАШЕ РЕШЕНИЕ'}</small>
    <h2>{winnerName} <span>+1</span></h2>
    <p>{round.decisionNote??'Вы согласовали победителя.'}</p>
  </div></div>;
}
