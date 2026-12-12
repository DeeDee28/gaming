'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Clapperboard, ExternalLink, Headphones, Music2, Pause, Play, Radio, RotateCcw, Sparkles } from 'lucide-react';
import { billboardStreamingUrl, compareOpenings, listenerSnapshotDate, musicReleaseLabels, openingById, openingComparisonReasons, thumbnailUrl, viewSnapshotDate, watchUrl } from '../data/openings';
import type { Action, PublicGame } from '../lib/game';
import { playbackPosition } from '../lib/opening-playback';
import { SourceLinks } from './round-report';
import { SharedVideo } from './shared-video';
import './opening-mode.css';

function clockText(seconds:number) {
  const whole=Math.floor(seconds);
  return `${Math.floor(whole/60)}:${String(whole%60).padStart(2,'0')}`;
}

function SharedSeek({position,duration,disabled,onSeek}:{position:number;duration:number;disabled:boolean;onSeek:(value:number)=>void}) {
  const [draft,setDraft]=useState<number|null>(null);
  const drag=useRef(false);
  const pending=useRef<number|null>(null);
  const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current);},[]);

  function finish() {
    if(timer.current)clearTimeout(timer.current);
    timer.current=null;
    drag.current=false;
    if(pending.current!==null) onSeek(pending.current);
    pending.current=null;
    setDraft(null);
  }

  const value=draft??Math.min(duration,Math.floor(position));
  return <label className="shared-seek">
    <span>Перемотка для обоих <output>{clockText(value)} / {clockText(duration)}</output></span>
    <input type="range" min={0} max={duration} step={1} value={value} disabled={disabled}
      onPointerDown={()=>{drag.current=true;if(timer.current)clearTimeout(timer.current);}}
      onPointerUp={finish} onBlur={finish}
      onPointerCancel={()=>{drag.current=false;pending.current=null;setDraft(null);}}
      onChange={event=>{
        const next=Number(event.currentTarget.value);
        pending.current=next;
        setDraft(next);
        if(timer.current)clearTimeout(timer.current);
        if(!drag.current)timer.current=setTimeout(finish,200);
      }} aria-label="Перемотка для обоих" aria-valuetext={clockText(value)}/>
  </label>;
}

export function OpeningBoard({game,actor,clockOffset,disabled,act,onDiscard}:{
  game:PublicGame;actor:number;clockOffset:number;disabled:boolean;act:(action:Action)=>void;onDiscard:()=>void;
}) {
  const [tick,setTick]=useState(()=>Date.now());
  const [volume,setVolume]=useState(0);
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
  const mayDiscard=['draw','debate'].includes(game.phase);

  const heading=game.phase==='draw'?'Вытяните опенинги':game.phase==='debate'?'Какой опенинг сильнее?':'Раунд решён';
  const hint=game.phase==='draw'?`Опенинг тянет ${game.players[game.turn]!.name}.`:game.phase==='debate'?'Послушайте оба клипа. Проголосуйте за победителя или вызовите друг друга на вокальную дуэль.':'Можно переслушать клипы и прочитать разбор ниже.';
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
            {selected&&playback?<SharedVideo key={opening.id} opening={opening} playback={playback} clockOffset={clockOffset} volume={volume} onVolumeChange={setVolume}/>:<div className="opening-thumbnail"><img src={thumbnailUrl(opening.videoId)} alt=""/><Play size={38}/></div>}
            <div className="opening-card-copy">
              <p className="opening-anime">{opening.anime} · {opening.season}</p>
              <h2>{opening.title}</h2><p className="opening-artist">{opening.artist}</p>
              {selected&&<SharedSeek key={opening.id} position={timeline} duration={opening.durationSeconds} disabled={disabled}
                onSeek={position=>act({type:'listen',card:opening.id,command:'seek',position})}/>}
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

const formatCount=new Intl.NumberFormat('ru-RU');

export function OpeningReport({cards}:{cards:[string,string]}) {
  const pair=cards.map(id=>openingById.get(id)!);
  const comparison=compareOpenings(pair[0],pair[1]);
  const favorite=comparison?pair[comparison.winner]:null;
  return <div className="community-result opening-report">
    <div className="verdict-kicker"><Clapperboard size={18}/><span>РАЗБОР ОПЕНИНГОВ</span><b>Редакционная оценка</b></div>
    <h2>{favorite?`Выше по оценке арены — ${favorite.title}`:'Равные оценки'}</h2>
    {comparison&&<p>{openingComparisonReasons[comparison.reason]}</p>}
    <div className="report-fighters">
      {pair.map(opening=><article key={opening.id}>
        <header className="fighter-power-heading"><h3>{opening.title}</h3><div className={`power-rank rank-${opening.rank.toLowerCase()}`}><span>Общий ранг</span><strong>{opening.rank}</strong></div></header>
        <p className="opening-anime">{opening.anime} · {opening.year} · {opening.artist}</p>
        <dl className="opening-review-facts">
          <div><dt>Популярность</dt><dd>
            <ul className="opening-audience">
              {opening.billboardJapan&&<li>
                <div className="opening-audience-label">Billboard Japan · Streaming Songs</div>
                {opening.billboardJapan.weekly&&<div className="opening-chart-result">
                  <strong>№{opening.billboardJapan.weekly.rank}</strong>
                  <a href={billboardStreamingUrl(opening.billboardJapan.weekly.date)} target="_blank" rel="noreferrer">Чарт от {opening.billboardJapan.weekly.date.split('-').reverse().join('.')}</a>
                </div>}
                {opening.billboardJapan.annual&&<div className="opening-chart-result">
                  <strong>№{opening.billboardJapan.annual.rank}</strong>
                  <a href={billboardStreamingUrl(opening.billboardJapan.annual.year)} target="_blank" rel="noreferrer">Итоги {opening.billboardJapan.annual.year} года</a>
                </div>}
              </li>}
              <li>
                <div className="opening-audience-label">Просмотры на YouTube</div>
                <strong>{opening.musicRelease.views===null?'Счётчик недоступен':formatCount.format(opening.musicRelease.views)}</strong>
                <span className="opening-music-source">
                  <a href={watchUrl(opening.musicRelease.videoId)} target="_blank" rel="noreferrer">{musicReleaseLabels[opening.musicRelease.kind]} · {opening.musicRelease.channel}</a>
                  {opening.musicRelease.views!==null&&<span>{opening.musicRelease.checkedOn??viewSnapshotDate}</span>}
                </span>
              </li>
              {opening.lastFm ? <li>
                <div className="opening-audience-label">Слушатели на Last.fm</div>
                <strong>{formatCount.format(opening.lastFm.listeners)}</strong>
                <div className="opening-audience-label">Записанные прослушивания · {formatCount.format(opening.lastFm.scrobbles)}</div>
                <span className="opening-music-source"><a href={opening.lastFm.url} target="_blank" rel="noreferrer">Страница песни на Last.fm</a><span>{opening.lastFm.checkedOn??listenerSnapshotDate}</span></span>
              </li> : <li><div className="opening-audience-label">Last.fm · статистика записи недоступна</div></li>}
            </ul>
          </dd></div>
          <div><dt>Реакция и культурный след</dt><dd>{opening.culture}</dd></div>
          <div><dt>Анимация и производство</dt><dd>{opening.production}<span className="opening-budget">Бюджет заставки не раскрыт в источниках.</span></dd></div>
          <div><dt>Сериал</dt><dd>{opening.series}</dd></div>
        </dl>
        <div className="opening-aura"><div><Sparkles size={17}/><span>Аура</span><b>{opening.aura.score}/10</b></div><h4>{opening.aura.label}</h4><p>{opening.aura.explanation}</p></div>
        <details><summary>Источники <ChevronDown size={15}/></summary><SourceLinks sources={opening.sources}/></details>
      </article>)}
    </div>
    <details><summary>Как мы оцениваем опенинги <ChevronDown size={15}/></summary>
      <p className="verdict-note">Billboard Japan объединяет стримы с нескольких площадок в Японии. Места в недельном и годовом чартах приведены за конкретные выпуски.</p>
      <SourceLinks sources={[{title:'Как Billboard Japan считает стримы',url:'https://www.billboard-japan.com/common/about/'}]}/>
      <p className="verdict-note">Арена сначала сравнивает общий ранг, затем ауру. При равенстве она усредняет позиции песен в колоде по просмотрам официальных роликов на YouTube и по числу слушателей на Last.fm. Если для пары доступен только один общий показатель, арена использует его. Арена присуждает очко по этому разбору, когда оба игрока выбирают «Оба хороши».</p>
    </details>
  </div>;
}
