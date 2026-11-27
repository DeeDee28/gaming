'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, Clapperboard, ExternalLink, Headphones, Music2, Pause, Play, Radio, RotateCcw, Sparkles } from 'lucide-react';
import { openingById, thumbnailUrl, viewSnapshotDate, watchUrl } from '../data/openings';
import type { Action, Game } from '../lib/game';
import { playbackPosition } from '../lib/opening-playback';
import { SourceLinks } from './round-report';
import { SharedVideo } from './shared-video';
import './opening-mode.css';

export function OpeningBoard({game,actor,clockOffset,disabled,act,onDiscard}:{
  game:Omit<Game,'used'>;actor:number;clockOffset:number;disabled:boolean;act:(action:Action)=>void;onDiscard:()=>void;
}) {
  const [tick,setTick]=useState(()=>Date.now());
  const playback=game.playback;
  const start=playback?.startsAt;
  useEffect(()=>{
    setTick(Date.now());
    if(start==null) return;
    const timer=setInterval(()=>setTick(Date.now()),500);
    return ()=>clearInterval(timer);
  },[start]);

  const active=playback?openingById.get(playback.card):null;
  const timeline=playback?playbackPosition(playback,tick+clockOffset):0;
  const playing=start!=null && !!active && timeline<active.durationSeconds;
  const completed=!!active && timeline>=active.durationSeconds;
  const mayDiscard=['draw','debate'].includes(game.phase)&&game.votes.every(vote=>vote===null);

  const heading=game.phase==='draw'?'Вытяните опенинги':game.phase==='debate'?'Какой опенинг сильнее?':'Раунд решён';
  const hint=game.phase==='draw'?`Опенинг тянет ${game.players[game.turn]!.name}.`:game.phase==='debate'?'Послушайте оба клипа. Чтобы засчитать очко, проголосуйте за одного победителя.':'Можно переслушать клипы и прочитать разбор ниже.';
  return <section className="opening-stage" aria-label="Клипы текущего раунда">
    <div className="arena-heading"><h1>{heading}</h1><p>{hint}</p></div>
    {active&&<div className="opening-sync"><Radio size={18}/><span>{playing?'Смотрим вместе':completed?'Клип закончился':'Общая пауза'}</span><strong>{active.title}</strong></div>}
    <div className="opening-lineup">
      {([0,1] as const).map(seat=>{
        const participant=game.players[seat]!;
        const id=game.cards[seat];
        const opening=id&&openingById.get(id);
        const selected=!!opening&&playback?.card===opening.id;
        const canDraw=game.phase==='draw'&&game.turn===seat&&actor===seat;
        const actionText=selected&&playing?'Пауза для обоих':selected&&completed?'Повторить вместе':selected?'Продолжить вместе':'Смотреть вместе';
        return <article className={`opening-card${selected?' listening':''}`} key={seat}>
          <div className="opening-card-seat"><strong>{participant.name}</strong><span>{participant.discarded?'Замена использована':'Одна замена'}</span></div>
          {opening?<>
            {selected&&playback?<SharedVideo key={opening.id} opening={opening} playback={playback} clockOffset={clockOffset}/>:<div className="opening-thumbnail"><img src={thumbnailUrl(opening.videoId)} alt=""/><Play size={38}/></div>}
            <div className="opening-card-copy">
              <p className="opening-anime">{opening.anime} · {opening.season}</p>
              <h2>{opening.title}</h2><p className="opening-artist">{opening.artist}</p>
              <div className="opening-controls">
                <button className={`button ${selected&&playing?'secondary':'primary'}`} disabled={disabled} onClick={()=>act({type:'listen',card:opening.id,command:selected&&playing?'pause':'play'})} aria-label={`${actionText}: ${opening.title}`}>
                  {selected&&playing?<Pause size={17}/>:<Play size={17}/>} {actionText}
                </button>
                {selected&&<button className="text-button" disabled={disabled} onClick={()=>act({type:'listen',card:opening.id,command:'restart'})}><RotateCcw size={15}/> С начала</button>}
                {!selected&&<a className="text-button" href={watchUrl(opening.videoId)} target="_blank" rel="noreferrer"><ExternalLink size={15}/> YouTube</a>}
              </div>
              {actor===seat&&mayDiscard&&<button className="discard-button" disabled={disabled||participant.discarded} onClick={onDiscard}><RotateCcw size={15}/> Заменить опенинг</button>}
            </div>
          </>:<div className="opening-empty">
            <Headphones size={45}/><h2>Опенинг ещё не выпал</h2>
            {canDraw?<button className="button primary" disabled={disabled} onClick={()=>act({type:'draw'})}><Music2 size={18}/> Вытянуть опенинг</button>:<p>{game.turn===seat?'Сейчас ход этого игрока':'Ждём своей очереди'}</p>}
          </div>}
        </article>;
      })}
    </div>
  </section>;
}

const grades=['S','A','B','C','D','F'] as const;
const formatViews=new Intl.NumberFormat('ru-RU',{notation:'compact',maximumFractionDigits:1});

export function OpeningReport({cards}:{cards:[string,string]}) {
  const pair=cards.map(id=>openingById.get(id)!);
  const [left,right]=pair;
  const order=grades.indexOf(left.rank)-grades.indexOf(right.rank);
  const favorite=order<0?left:order>0?right:null;
  return <div className="community-result opening-report">
    <div className="verdict-kicker"><Clapperboard size={18}/><span>РАЗБОР ОПЕНИНГОВ</span><b>Редакционная оценка</b></div>
    <h2>{favorite?`Выше по оценке арены — ${favorite.title}`:`Оба опенинга в ранге ${left.rank}`}</h2>
    <div className="report-fighters">
      {pair.map(opening=><article key={opening.id}>
        <header className="fighter-power-heading"><h3>{opening.title}</h3><div className={`power-rank rank-${opening.rank.toLowerCase()}`}><span>Общий ранг</span><strong>{opening.rank}</strong></div></header>
        <p className="opening-anime">{opening.anime} · {opening.year} · {opening.artist}</p>
        <dl className="opening-review-facts">
          <div><dt>Популярность</dt><dd><span className="opening-view-count">{formatViews.format(opening.views)} просмотров этого клипа · {viewSnapshotDate}</span>{opening.reach}</dd></div>
          <div><dt>Реакция и культурный след</dt><dd>{opening.culture}</dd></div>
          <div><dt>Анимация и производство</dt><dd>{opening.production}<span className="opening-budget">Бюджет заставки не раскрыт в источниках.</span></dd></div>
          <div><dt>Сериал</dt><dd>{opening.series}</dd></div>
        </dl>
        <div className="opening-aura"><div><Sparkles size={17}/><span>Аура</span><b>{opening.aura.score}/10</b></div><h4>{opening.aura.label}</h4><p>{opening.aura.explanation}</p></div>
        <details><summary>Источники <ChevronDown size={15}/></summary><SourceLinks sources={opening.sources}/></details>
      </article>)}
    </div>
    <details><summary>Как мы оцениваем опенинги <ChevronDown size={15}/></summary><p className="verdict-note">Общий ранг от S до F учитывает известность, приём аудитории и то, как музыка и монтаж работают вместе. Аура — субъективная оценка характера клипа по этим наблюдениям. Очко в матче присуждают игроки.</p></details>
  </div>;
}
