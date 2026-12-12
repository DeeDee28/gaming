'use client';

import { useEffect, useRef, useState } from 'react';
import { AudioLines, Check, Headphones, Mic, Music2, Play, RotateCcw, Speaker, Square, Trophy } from 'lucide-react';
import { openingById, watchUrl, type Opening } from '../data/openings';
import { chorusStart } from '../data/chorus-starts';
import type { Action, PublicGame, Round } from '../lib/game';
import { captureTake, playChorus, type CaptureProgress } from '../lib/vocal-capture';
import { chorusSeconds, type VocalTake } from '../lib/vocal-score';
import { loadYouTube, type YouTubePlayer } from './shared-video';
import './vocal-duel.css';

type Props = { game: PublicGame; actor: number; disabled: boolean; act: (action: Action) => void };

export function DuelChallenge({game, actor, disabled, act}: Props) {
  const duel = game.duel;
  const invited = duel && duel.challenger !== actor;
  const opponent = game.players[1 - actor]!.name;
  return <section className="duel-offer" aria-label="Вокальная дуэль">
    <div className="duel-badge"><Mic size={24}/></div>
    <div className="duel-offer-copy" role="status">
      <h3>{invited ? opponent + ' вызывает тебя на дуэль' : duel ? 'Вызов отправлен' : 'Не можете договориться?'}</h3>
      <p>{duel && !invited ? 'Ждём, пока соперник примет вызов.' :
        'Напойте по 8 секунд своего припева словами или звуками. Кто точнее попадёт в мелодию и ритм, получит очко.'}</p>
    </div>
    <div className="duel-actions">
      {!duel && <button className="button duel-button" disabled={disabled} onClick={()=>act({type:'challenge'})}><Mic size={18}/>Вызвать на дуэль</button>}
      {invited && <button className="button duel-button" disabled={disabled} onClick={()=>act({type:'accept-duel',duelId:duel.id})}><Check size={18}/>Принять вызов</button>}
      {duel && <button className="text-button" disabled={disabled} onClick={()=>act({type:'cancel-duel',duelId:duel.id})}>{invited?'Отклонить':'Отозвать вызов'}</button>}
    </div>
  </section>;
}

function formatTime(value: number) {
  return Math.floor(value / 60) + ':' + String(value % 60).padStart(2,'0');
}

function audioError(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError') return 'Нужен доступ к микрофону. В наушниках также разреши звук вкладки игры.';
    if (error.name === 'NotFoundError') return 'Браузер не видит микрофон. Подключи его и повтори попытку.';
    if (error.name === 'NotReadableError') return 'Микрофон занят или отключён. Проверь устройство и повтори попытку.';
    return 'Не удалось получить звук. Проверь разрешения браузера или попробуй через динамики.';
  }
  return error instanceof Error ? error.message : 'Попробуй ещё раз. Проверь звук и микрофон.';
}

const stepTitles = {
  permission: 'Разреши доступ к звуку',
  loading: 'Запускаем припев…',
  external: 'Включи припев на другом устройстве',
  listen: 'Слушай припев',
  countdown: 'Приготовься',
  sing: 'Теперь твоя очередь!',
};

function TakeRecorder({opening, disabled, send}: {
  opening: Opening; disabled: boolean; send: (take: VocalTake) => void;
}) {
  const [source, setSource] = useState<'tv'|'release'|'external'>('tv');
  const external = source === 'external';
  const initial = chorusStart(opening,source === 'release');
  const videoId = source === 'release' ? opening.musicRelease.videoId : opening.videoId;
  const [start, setStart] = useState(initial);
  const [previewed, setPreviewed] = useState<number | null>(null);
  const [volume, setVolume] = useState(65);
  const [headphones, setHeadphones] = useState(false);
  const [tabSupported, setTabSupported] = useState(false);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<CaptureProgress | null>(null);
  const [take, setTake] = useState<VocalTake | null>(null);
  const player = useRef<YouTubePlayer | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const active = useRef<AbortController | null>(null);

  function stop() {
    active.current?.abort();
    active.current = null;
    player.current?.pauseVideo();
    setProgress(null);
  }

  function switchSource(next: typeof source) {
    setSource(next);
    setStart(chorusStart(opening,next === 'release'));
    setPreviewed(null);
    setReady(false);
    setLoadError(false);
    setHeadphones(false);
    setError('');
  }

  useEffect(() => {
    setTabSupported(typeof navigator.mediaDevices?.getDisplayMedia === 'function');
    let disposed = false;
    let instance: YouTubePlayer | undefined;
    const timeout = external ? undefined : window.setTimeout(failed, 18000);
    function failed() {
      if (disposed) return;
      clearTimeout(timeout);
      active.current?.abort();
      active.current = null;
      setProgress(null);
      setReady(false);
      if (source === 'tv') switchSource('release');
      else setLoadError(true);
    }
    function interrupt() {
      if (!active.current) return;
      stop();
      setError('Попытка прервана. Запусти её ещё раз на открытой вкладке игры.');
    }
    function visibility() {
      if (document.hidden) interrupt();
    }
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', interrupt);
    if (!external) loadYouTube().then(api => {
      if (disposed || !host.current) return;
      const frame = document.createElement('iframe');
      frame.title = 'Припев — ' + opening.title;
      frame.allow = 'autoplay; encrypted-media; picture-in-picture';
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      const params = new URLSearchParams({ enablejsapi:'1', origin:location.origin, playsinline:'1', controls:'0', rel:'0', start:String(initial) });
      frame.src = 'https://www.youtube-nocookie.com/embed/' + videoId + '?' + params;
      host.current.replaceChildren(frame);
      instance = new api.Player(frame, { events: {
        onReady: ({target}) => {
          if (disposed) return;
          clearTimeout(timeout);
          player.current = target;
          target.setVolume(65);
          setReady(true);
          setLoadError(false);
        },
        onError: failed,
        onAutoplayBlocked: () => {
          if (disposed) return;
          stop();
          setError('Браузер приостановил видео. Сначала нажми «Послушать припев», затем начни попытку.');
        },
      }});
    }).catch(failed);
    return () => {
      disposed = true;
      clearTimeout(timeout);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', interrupt);
      active.current?.abort();
      player.current = null;
      instance?.destroy();
    };
  }, [source, videoId, opening.title, initial]);

  async function run(preview: boolean) {
    if ((!player.current && !external) || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setError('');
    try {
      player.current?.setVolume(volume);
      if (preview && player.current) {
        await playChorus(player.current, start, controller.signal, setProgress);
        if (!controller.signal.aborted) setPreviewed(start);
      } else {
        const recorded = await captureTake(player.current, start, headphones, controller.signal, setProgress);
        if (!controller.signal.aborted) setTake(recorded);
      }
    } catch (e) {
      if (!controller.signal.aborted) setError(audioError(e));
    } finally {
      if (active.current === controller) {
        active.current = null;
        setProgress(null);
      }
    }
  }

  return <div className="duel-recorder">
    <div className="duel-clip">
      {!external && <div className="shared-video-frame" ref={host}/>}
      <div className="duel-clip-title"><h3>{opening.title}</h3><p>{opening.artist} · {opening.anime}</p>
        {source==='release' && !loadError && <p className="duel-help">Вместо ТВ-версии доступен музыкальный релиз. Проверь начало припева.</p>}
        {external ? <p>Припев начинается примерно с {formatTime(start)}. <a className="text-button" href={watchUrl(videoId)+'&t='+start+'s'} target="_blank" rel="noreferrer">Открыть на YouTube</a></p> :
        <label className="duel-volume">Громкость клипа
          <input type="range" min={1} max={100} value={volume} onChange={event=>{
            const level = event.currentTarget.valueAsNumber;
            setVolume(level);
            player.current?.setVolume(level);
          }}/>
          <output>{volume}%</output>
        </label>}
      </div>
    </div>
    <div className="duel-instructions">
      {take ? <>
        <span className="duel-kicker"><Check size={18}/> ПОПЫТКА ГОТОВА</span>
        <h2>Отправить результат?</h2>
        <p>Проценты откроются, когда вы оба отправите попытки.</p>
        <div className="duel-actions">
          <button className="button duel-button" disabled={disabled} onClick={()=>send(take)}><Check size={18}/>Отправить попытку</button>
          <button className="text-button" disabled={disabled} onClick={()=>setTake(null)}><RotateCcw size={16}/>Спеть заново</button>
        </div>
      </> : progress ? <>
        <span className="duel-kicker"><AudioLines size={18}/> ТВОЙ ПРИПЕВ</span>
        <h2 role="status">{external && progress.step==='countdown'?'Выключи музыку и приготовься':stepTitles[progress.step]}</h2>
        {progress.step === 'countdown' && <strong className="duel-count">{progress.seconds}</strong>}
        {(progress.step === 'listen' || progress.step === 'sing') && <>
          <progress className="duel-progress" value={progress.seconds} max={chorusSeconds} aria-label="Время фрагмента"/>
          <p>{Math.max(0, Math.ceil(chorusSeconds-progress.seconds))} сек. · {progress.step === 'listen' ? 'Запомни мелодию' : 'Пой, мычи или напевай звуками'}</p>
          {progress.step === 'sing' && <label className="duel-level">Микрофон <meter min="0" max="1" value={progress.level ?? 0}/></label>}
        </>}
        <button className="text-button" onClick={stop}><Square size={15}/>Остановить</button>
      </> : external ? <>
        <h2>Припев с другого устройства</h2>
        <p>На телефоне или другом устройстве поставь свой припев на паузу в начале. Нажми кнопку ниже и включи музыку по сигналу. Через 8 секунд останови её и после отсчёта напой тот же фрагмент.</p>
        <button className="button duel-button" onClick={()=>run(false)} disabled={disabled}><Mic size={18}/>Включить микрофон</button>
        <button className="text-button" onClick={()=>switchSource('tv')}>Вернуться к плееру</button>
      </> : loadError ? <>
        <h2>Клип не открылся</h2>
        <p role="alert">YouTube не воспроизвёл обе версии. Можно включить припев с другого устройства рядом с микрофоном.</p>
        <button className="button duel-button" onClick={()=>switchSource('external')}>С другого устройства</button>
        <button className="text-button" onClick={()=>switchSource('tv')}><RotateCcw size={16}/>Загрузить клип заново</button>
      </> : <>
        <span className="duel-kicker"><Music2 size={17}/> ТВОЙ ПРИПЕВ · {formatTime(start)}–{formatTime(start+chorusSeconds)}</span>
        <h2>Послушай и повтори</h2>
        <p>{previewed === start
          ? 'Это припев? Начни попытку. Фрагмент прозвучит ещё раз. После отсчёта повтори мелодию словами, на «ла-ла» или с закрытым ртом.'
          : 'Послушай 8 секунд без микрофона. Метка примерная. Если попался куплет, уточни начало припева.'}</p>
        <div className="duel-timing">
          <button className={previewed===start?'text-button':'button duel-button'} onClick={()=>run(true)} disabled={!ready}><Play size={16}/>{!ready?'Загружаем клип…':previewed===start?'Ещё раз':'Послушать припев'}</button>
          <details>
            <summary>Уточнить начало</summary>
            <input type="range" min={0} max={source==='release'?120:opening.durationSeconds-chorusSeconds-1} value={start}
              aria-label="Начало припева" aria-valuetext={formatTime(start)} onChange={event=>setStart(event.currentTarget.valueAsNumber)}/>
            <button className="text-button" onClick={()=>setStart(initial)}>Вернуть {formatTime(initial)}</button>
          </details>
        </div>
        {previewed === start && tabSupported && <div className="duel-source" role="group" aria-label="Где звучит клип">
          <button aria-pressed={!headphones} onClick={()=>setHeadphones(false)}><Speaker size={16}/>Динамики</button>
          <button aria-pressed={headphones} onClick={()=>setHeadphones(true)}><Headphones size={16}/>Наушники</button>
        </div>}
        {previewed === start && <p className="duel-help">{headphones ? 'Выбери вкладку игры со звуком. Браузер запросит показ вкладки, игра анализирует только звук.' : 'Включи динамики, чтобы микрофон услышал припев. Пока он звучит, соблюдай тишину.'}</p>}
        {previewed === start && ready && <button className="button duel-button" onClick={()=>run(false)} disabled={disabled}><Mic size={18}/>Начать попытку</button>}
      </>}
      {error && <p role="alert" className="duel-error">{error}</p>}
    </div>
  </div>;
}

export function VocalArena({game, actor, disabled, act}: Props) {
  const duel = game.duel!;
  const arena = useRef<HTMLElement>(null);
  useEffect(() => { arena.current?.scrollIntoView({block:'start'}); }, [duel.id]);
  const opening = openingById.get(game.cards[actor]!)!;
  const sent = duel.submitted[actor];
  return <section ref={arena} className="vocal-arena" aria-label="Вокальная дуэль">
    <div className="arena-heading"><h1>Вокальная дуэль</h1>
      <p>Каждый поёт свой припев. Очко получит тот, кто точнее повторит мелодию и ритм.</p>
    </div>
    {duel.tie !== undefined && <p className="duel-tie" role="status">У обоих {duel.tie}%. Перепев! Очко пока у арены.</p>}
    <div className="duel-seats" role="status">{([0,1] as const).map(seat=><div key={seat}>
      <strong>{game.players[seat]!.name}{seat===actor?' · ты':''}</strong>
      <span>{duel.submitted[seat]?<><Check size={16}/>Попытка принята</>:openingById.get(game.cards[seat]!)!.title}</span>
    </div>)}</div>
    {sent ? <div className="duel-wait"><Check size={36}/><h2>Попытка принята</h2><p>Ждём соперника. Оценки откроются одновременно.</p></div> :
      <TakeRecorder key={duel.id} opening={opening} disabled={disabled} send={take=>act({type:'sing',duelId:duel.id,card:opening.id,take})}/>}
    <div className="duel-footer">
      <p>Звук обрабатывается на устройстве. На сервер уходят только числовые признаки мелодии и ритма.</p>
      <button className="text-button" disabled={disabled} onClick={()=>act({type:'cancel-duel',duelId:duel.id})}>Вернуться к голосованию</button>
    </div>
  </section>;
}

export function VocalResult({round, game}: {round: Round; game: PublicGame}) {
  const result = useRef<HTMLElement>(null);
  useEffect(() => {
    if (game.phase === 'reveal') result.current?.closest('.reveal-panel')?.scrollIntoView({block:'start'});
  }, [game.phase]);
  if (!round.similarity) return null;
  return <section ref={result} className="duel-result" aria-label="Результаты вокальной дуэли">
    <h3><Mic size={19}/> Сходство с припевом</h3>
    {round.similarity.map((score, seat)=><div key={seat} className={seat===round.winner?'duel-winner':''}>
      <span>{seat===round.winner && <Trophy size={16}/>}{game.players[seat]!.name} · {openingById.get(round.cards[seat])!.title}</span>
      <progress aria-label={'Сходство — '+game.players[seat]!.name} max={100} value={score}/>
      <strong>{score}%</strong>
    </div>)}
    <p>Игровая оценка мелодии и ритма. Можно петь в своей тональности. Слова и произношение на балл не влияют.</p>
  </section>;
}
