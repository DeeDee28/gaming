'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, Link2, Shield, Sparkles, Swords, Users } from 'lucide-react';
import { techniques } from '../data/techniques';
import { levelLabels, powerLevels } from '../data/power-levels';
import type { Character, Source } from '../data/types';
import type { AnalysisState } from '../lib/analysis-types';
import type { Verdict } from '../lib/verdict';

type Card = Omit<Character,'rating'>;
const confidence = {high:'высокая',medium:'средняя',low:'низкая'};
const statusText = {
  pending:'Ищем обсуждения пары и проверяем её техники…',
  disabled:'Живой анализ выключен. Разбор по досье.',
  unavailable:'Живой анализ сейчас недоступен. Ниже оценка по досье.',
  limit:'Дневной лимит новых разборов исчерпан. Ниже оценка по досье.',
};

export function SourceLinks({sources}:{sources:Source[]}) {
  return <div className="source-links">{sources.map(source=><a href={source.url} key={source.url} target="_blank" rel="noreferrer">{source.title}<Link2 size={13}/></a>)}</div>;
}

export function FighterProfile({card}:{card:Card}) {
  return <div className="fighter-profile">
    <p className="dossier-form">{card.form}</p>
    <p>{card.intro}</p>
    <h4>Что показал в бою</h4>
    <ul>{card.feats.map(feat=><li key={feat}>{feat}</li>)}</ul>
    <p className="profile-mechanics"><strong>Как работает форма.</strong> {card.caveat}</p>
  </div>;
}

function FighterTechniques({id}:{id:string}) {
  const moves=techniques[id];
  const levels=powerLevels[id];
  return <dl className="report-techniques">
    {(['attack','defense'] as const).map(kind=>{
      const {name,example}=moves[kind];
      const {level,basis}=levels[kind];
      const Icon=kind==='attack'?Swords:Shield;
      return <div key={kind}>
        <dt><span><Icon size={16}/> {kind==='attack'?'Пиковая атака':'Лучшая защита'}</span><span className="technique-level">{levelLabels[level]}</span></dt>
        <dd><strong>{name}</strong><p>{example}</p><p className="level-basis">{basis}</p></dd>
      </div>;
    })}
  </dl>;
}

export function RoundReport({code,token,round,cards,verdict,enabled}:{
  code:string;token:string;round:number;cards:[Card,Card];verdict:Verdict;enabled:boolean;
}) {
  const [state,setState]=useState<AnalysisState>({status:'pending',retryAfter:4000});
  const firstId=cards[0].id;
  const secondId=cards[1].id;
  const mirror=firstId===secondId;
  useEffect(()=>{
    if (!enabled || mirror) return;
    const controller = new AbortController();
    let timer:ReturnType<typeof setTimeout>;
    let retries = 0;
    async function poll() {
      try {
        const response=await fetch(`/api/rooms/${code}/analysis`,{
          method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},
          body:JSON.stringify({round}),signal:controller.signal,
        });
        if (!response.ok) throw new Error('Analysis request failed');
        const next=await response.json() as AnalysisState;
        if (controller.signal.aborted) return;
        setState(next);
        if(next.status==='pending') timer=setTimeout(poll,next.retryAfter);
      } catch {
        if(controller.signal.aborted) return;
        if(retries++<2) timer=setTimeout(poll,4000);
        else setState({status:'unavailable'});
      }
    }
    poll();
    return ()=>{controller.abort();clearTimeout(timer);};
  },[code,token,round,enabled,mirror,firstId,secondId]);

  const status = mirror ? 'mirror' : enabled ? state.status : 'disabled';
  const result = enabled && state.status==='ready' ? state.analysis : null;
  const winner = result ? cards.find(card=>card.id===result.winner) : cards.find(card=>card.id===verdict.winner);
  const community = result?.community ?? verdict.community;
  const communityLabel = result?.community ? 'Найдено при разборе' : verdict.community ? 'Из проверенных веток' : null;
  return <div className="community-result round-report">
    <div className="verdict-kicker"><Sparkles size={18}/><span>РАЗБОР ДУЭЛИ</span><b>{result?'GPT-6.2 Sol с веб-поиском':verdict.kind}</b></div>
    {status in statusText&&<p className="analysis-status" role="status">{statusText[status as keyof typeof statusText]}</p>}
    <h2>{winner?`Фаворит — ${winner.name}`:verdict.title}</h2>
    {result&&<p className="report-confidence">Уверенность модели — {confidence[result.confidence]}</p>}
    <p>{result?.summary??verdict.summary}</p>
    {result&&<div className="report-reasons">
      <h3>Почему он выигрывает</h3>
      {result.reasons.map((reason,i)=><div className="report-reason" key={i}><h4>{reason.title}</h4><p>{reason.detail}</p><SourceLinks sources={reason.sources}/></div>)}
      <h3>Шанс соперника</h3><p>{result.counter}</p>
    </div>}
    <div className="report-fighters">{(mirror?[cards[0]]:cards).map(card=><article key={card.id}>
      <header className="fighter-power-heading"><h3>{card.name}</h3><div className={`power-rank rank-${card.powerRank.toLowerCase()}`}><span>Общая сила</span><strong>{card.powerRank}</strong></div></header>
      <FighterTechniques id={card.id}/><FighterProfile card={card}/>
    </article>)}</div>
    <details><summary>Как читать уровни и ранги <ChevronDown size={15}/></summary>
      <p className="verdict-note">S, A, B и C — общий ранг среди бойцов арены, от высшего к базовому. Оценка учитывает боевой потенциал всей прайм-формы. Масштаб отдельного приёма оценивается по показанным сценам. Для уклонения, восстановления и особых эффектов указываются возможности и условия срабатывания.</p>
    </details>
    {!mirror&&<div className="report-community">
      <h3><Users size={19}/> Что обсуждали фанаты</h3>
      {community?<><span className="report-confidence">{communityLabel}</span><p>{community.summary}</p><SourceLinks sources={community.sources}/></>:
        <p>{result?'В веб-поиске не нашлось подтверждённой ветки с прямым сравнением.':'В подборке арены пока нет проверенного сравнения этой пары.'}</p>}
    </div>}
    <details><summary>Источники досье <ChevronDown size={15}/></summary>
      {!result&&<p className="verdict-note">{verdict.note}</p>}
      <SourceLinks sources={verdict.sources}/>
    </details>
  </div>;
}
