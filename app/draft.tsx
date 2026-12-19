'use client';

import { Brain, BicepsFlexed, Check, GraduationCap, Layers3, Plus, RotateCcw, Shield, Sparkles, Swords, Trophy, Zap } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import type { Action, Mode, PublicGame } from '../lib/game';
import type { Character } from '../data/types';
import { slots, slotLabels, slotScore, type Slot } from '../data/slots';
import { matchModes, NextMatchControls, RoundVotes } from './round-controls';
import './draft.css';

const icons = {
  strength: BicepsFlexed, combat: Swords, intellect: Brain, body: Shield,
  abilities: Sparkles, sensei: GraduationCap, speed: Zap,
};

export function ModePicker({mode, select, fighters, worlds, clips}: {
  mode: Mode; select: (mode: Mode) => void; fighters: number; worlds: number; clips: number;
}) {
  const descriptions = {
    chaos: ['Общая колода', `Тяните случайных бойцов из общей колоды. В игре ${fighters} персонажей.`],
    universe: ['Личные колоды', `Каждому выпадут 5 миров из ${worlds}. Выберите один на весь матч.`],
    openings: ['Совместный просмотр', `Смотрите клипы и соревнуйтесь в пении. В колоде ${clips} опенингов.`],
    draft: ['7 слотов · 1 дуэль', 'Соберите бойца из семи персонажей и решите, кто победит.'],
  };
  return <div className="arena-modes" role="group" aria-label="Режим игры">
    {(Object.keys(matchModes) as Mode[]).map(key => {
      const {label, icon: Icon} = matchModes[key];
      const [tag, description] = descriptions[key];
      return <button key={key} className={'arena-choice choice-'+key}
        aria-pressed={mode===key} onClick={()=>select(key)}>
        <span className="choice-icon"><Icon size={22}/></span>
        <span className="choice-caption">{tag}</span>
        <strong>{label}</strong>
        <span className="choice-check">{mode===key && <Check size={14}/>}</span>
        <span className="choice-description">{description}</span>
      </button>;
    })}
  </div>;
}

export function FighterStats({id}: {id: string}) {
  return <span className="fighter-stats" aria-label="Характеристики из 100">
    {slots.map(slot => {
      const value = slotScore(id,slot);
      return <span className="stat-line" key={slot}>
        <span>{slotLabels[slot]}</span><i><i style={{width:value+'%'}}/></i><b>{value}</b>
      </span>;
    })}
  </span>;
}

type Card = Omit<Character, 'rating'>;
type DraftProps = {
  game: PublicGame; actor: number; disabled: boolean; act: (action: Action) => void;
  find: (id: string) => Card; inspect: (card: Card) => void; portrait: (card: Card) => ReactNode;
  leave: () => void;
};

export function DraftBoard({game,actor,disabled,act,find,inspect,portrait,leave}: DraftProps) {
  const heading = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (game.phase === 'finished') heading.current?.scrollIntoView({block:'nearest'});
  }, [game.phase]);

  const builds = game.builds!;
  const drawing = game.phase==='draw';
  const mine = game.turn===actor;
  const current = game.players[game.turn]!;
  const cardId = game.cards[game.turn];
  const card = cardId ? find(cardId) : null;
  const total = Object.keys(builds[0]).length + Object.keys(builds[1]).length;
  const winner = game.players[game.scores[0]===1 ? 0 : 1]!;
  const opponent = 1-actor;

  function side(seat: number) {
    const player = game.players[seat]!;
    return <div className={'draft-player seat-'+seat}>
      <span>{seat===actor?'Твой боец':'Соперник'} · {player.discarded?'Замена использована':'1 замена'}</span>
      <strong>{player.name}</strong><b>{Object.keys(builds[seat]).length}/7</b>
    </div>;
  }

  function cell(seat: number, slot: Slot) {
    const id = builds[seat][slot];
    const style = 'draft-cell seat-'+seat;
    if (id) {
      const fighter = find(id);
      return <button className={style+' filled'} onClick={()=>inspect(fighter)}
        aria-label={`${slotLabels[slot]} · ${fighter.name} · ${slotScore(id,slot)} из 100. Открыть досье`}>
        {portrait(fighter)}<span>{fighter.name}</span><b>{slotScore(id,slot)}</b>
      </button>;
    }
    if (mine && seat===actor && card) {
      return <button className={style+' available'} disabled={disabled}
        aria-label={`Выбрать: ${slotLabels[slot]}`}
        onClick={()=>act({type:'assign',slot,card:card.id})}>
        <Plus size={18}/><span>Выбрать</span>
      </button>;
    }
    return <div className={style+' vacant'}>—</div>;
  }

  return <section className="draft-board">
    <div ref={heading} className="draft-head" aria-live="polite">
      {drawing ? <>
        {card && <button className="draft-face" onClick={()=>inspect(card)} aria-label={'Досье: '+card.name}>{portrait(card)}</button>}
        <div className="draft-prompt">
          <div className="eyebrow">Ход {total+1} / 14 · {mine?'Твой ход':current.name}</div>
          <h1>{card ? card.name : mine ? 'Вытяни бойца' : 'Ход соперника'}</h1>
          {card && <small>{card.form}</small>}
          <p>{mine ? card ? 'Выбери свободный слот. Выбор окончательный.' : 'От каждого бойца можно взять одно свойство.'
            : card ? 'Соперник выбирает свойство.' : 'Соперник тянет карту.'}</p>
        </div>
        {mine && (!card
          ? <button className="button primary" disabled={disabled} onClick={()=>act({type:'draw'})}><Layers3 size={18}/>Вытянуть карту</button>
          : !current.discarded && <button className="button secondary" disabled={disabled} onClick={()=>act({type:'discard',card:card.id})}><RotateCcw size={16}/>Заменить · 1 раз</button>)}
      </> : game.phase==='finished' ? <><Trophy size={32}/><h1>Победа · {winner.name}</h1></>
        : <div><h1>Бойцы собраны</h1><p>Сравните свойства и договоритесь о победителе.</p></div>}
    </div>
    <div className="draft-row">{side(actor)}<strong className="draft-vs">VS</strong>{side(opponent)}</div>
    {slots.map(slot => {
      const Icon = icons[slot];
      return <div className="draft-row" key={slot}>
        {cell(actor,slot)}<div className="draft-label"><Icon size={16}/>{slotLabels[slot]}</div>{cell(opponent,slot)}
      </div>;
    })}
    <p className="draft-note">Оценка свойства открывается после выбора слота.</p>
    {game.draftAdvice ? <section className="decision-panel" aria-live="polite"><div><h2>Прогноз ИИ</h2><p>{game.draftAdvice}</p></div></section>
      : game.phase==='debate' && <button className="button secondary" disabled={disabled} onClick={()=>act({type:'draft-advice'})}><Brain size={18}/>Спросить ИИ</button>}
    {game.phase==='debate' && <RoundVotes game={game} actor={actor} disabled={disabled} act={act}/>}
    {game.phase==='finished' && <><NextMatchControls game={game} actor={actor} disabled={disabled} act={act}/>
      <button className="text-button" onClick={leave}>Вернуться на главную</button></>}
  </section>;
}
