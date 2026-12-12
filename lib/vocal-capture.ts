import { musicFrame, vocalPitch } from './vocal-features';
import { checkMusic, checkVoice, frameCount, framesPerSecond, type VocalTake } from './vocal-score';
import type { YouTubePlayer } from '../app/shared-video';

export type CaptureStep = 'permission' | 'loading' | 'external' | 'listen' | 'countdown' | 'sing';
export type CaptureProgress = { step: CaptureStep; seconds: number; level?: number };
type Progress = (state: CaptureProgress) => void;

function nextTick(signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      if (signal.aborted) reject(new DOMException('Остановлено', 'AbortError'));
      else resolve();
    }, 20);
    if (signal.aborted) {
      clearTimeout(timer);
      reject(new DOMException('Остановлено', 'AbortError'));
    }
  });
}

function stopTracks(stream?: MediaStream) {
  stream?.getTracks().forEach(track => track.stop());
}

function analyser(context: AudioContext, stream: MediaStream) {
  const source = context.createMediaStreamSource(stream);
  const node = context.createAnalyser();
  node.fftSize = context.sampleRate > 60000 ? 8192 : 4096;
  node.smoothingTimeConstant = 0;
  source.connect(node);
  return node;
}

// Lock sampling to the actual player position. Buffering and an early YouTube
// keyframe must not become part of the reference melody.
export async function playChorus(player: YouTubePlayer, start: number, signal: AbortSignal,
  progress: Progress, source?: AnalyserNode) {
  const spectrum = new Float32Array(source?.frequencyBinCount ?? 0);
  const music: string[] = [];
  const deadline = performance.now() + 28000;
  const seekDeadline = performance.now() + 1500;
  let next = 0;
  progress({ step: 'loading', seconds: 0 });
  player.unMute();
  player.seekTo(Math.max(0, start - 0.45), true);
  player.playVideo();
  try {
    while (next < frameCount) {
      await nextTick(signal);
      if (performance.now() > deadline) throw new Error('Клип не запустился. Проверь воспроизведение и повтори.');
      if (player.getPlayerState() !== 1) continue;
      const elapsed = player.getCurrentTime() - start;
      // While seeking again the iframe can briefly report the last playback position.
      if (next === 0 && elapsed > 0.5 && performance.now() < seekDeadline) continue;
      if (elapsed < (next + 0.8) / framesPerSecond) continue;
      if (elapsed > next / framesPerSecond + 0.5) throw new Error('Клип промотался. Запусти припев заново.');
      if (source) {
        source.getFloatFrequencyData(spectrum);
        music.push(musicFrame(spectrum, source.context.sampleRate / source.fftSize));
      }
      next++;
      progress({ step: 'listen', seconds: next / framesPerSecond });
    }
  } finally {
    if (!signal.aborted) player.pauseVideo();
  }
  return music.join('');
}

// If neither embed is playable, the same cue can be played on another device.
// Begin at the first tonal sound so the time it takes to press Play is excluded.
async function listenExternal(source: AnalyserNode, signal: AbortSignal, progress: Progress) {
  progress({step:'external',seconds:0});
  const spectrum = new Float32Array(source.frequencyBinCount);
  const music: string[] = [];
  const deadline = performance.now() + 15000;
  let start = 0;
  while (music.length < frameCount) {
    await nextTick(signal);
    const now = performance.now();
    if (!music.length && now > deadline) throw new Error('Не слышно музыку. Включи припев рядом с микрофоном.');
    if (music.length && now < start + 1000 * music.length / framesPerSecond) continue;
    if (music.length && now > start + 1000 * music.length / framesPerSecond + 500) {
      throw new Error('Звук прервался. Повтори попытку.');
    }
    source.getFloatFrequencyData(spectrum);
    const frame = musicFrame(spectrum,source.context.sampleRate/source.fftSize);
    if (!music.length) {
      if (frame === '000000000000') continue;
      start = now;
    }
    music.push(frame);
    progress({step:'listen',seconds:music.length/framesPerSecond});
  }
  return music.join('');
}

export async function captureTake(player: YouTubePlayer | null, start: number, headphones: boolean,
  signal: AbortSignal, progress: Progress): Promise<VocalTake> {
  if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
    throw new Error('Открой игру в браузере с поддержкой микрофона, например в Chrome или Safari.');
  }
  progress({ step: 'permission', seconds: 0 });
  const context = new AudioContext();
  let microphone: MediaStream | undefined;
  let tab: MediaStream | undefined;
  let closing = false;
  function close() {
    stopTracks(tab);
    stopTracks(microphone);
    if (!closing && context.state !== 'closed') void context.close().catch(() => {});
    closing = true;
  }
  signal.addEventListener('abort', close, { once: true });
  try {
    signal.throwIfAborted();
    const resumed = context.resume().then(() => true, () => false);
    if (headphones) {
      tab = await navigator.mediaDevices.getDisplayMedia({
        audio: true, video: true, preferCurrentTab: true, selfBrowserSurface: 'include',
        surfaceSwitching: 'exclude', systemAudio: 'exclude',
      } as DisplayMediaStreamOptions);
      signal.throwIfAborted();
      const screen = tab.getVideoTracks()[0];
      if (screen?.getSettings().displaySurface !== 'browser' || !tab.getAudioTracks().length) {
        throw new Error('Выбери вкладку игры и включи «Поделиться аудио вкладки».');
      }
      // Browsers require video to request tab audio. No video frames are read.
      screen.enabled = false;
    }
    microphone = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    signal.throwIfAborted();
    if (!await resumed) throw new Error('Браузер не запустил звук. Повтори попытку.');
    signal.throwIfAborted();
    const mic = analyser(context, microphone);
    const reference = tab ? analyser(context, tab) : mic;
    const music = player ? await playChorus(player, start, signal, progress, reference)
      : await listenExternal(reference,signal,progress);
    stopTracks(tab);
    tab = undefined;
    checkMusic(music);
    const begin = performance.now() + 3000;
    let lastCount = 0;
    while (performance.now() < begin) {
      const seconds = Math.ceil((begin - performance.now()) / 1000);
      if (lastCount !== seconds) progress({ step: 'countdown', seconds });
      lastCount = seconds;
      await nextTick(signal);
    }
    const samples = new Float32Array(mic.fftSize);
    const voice: number[] = [];
    progress({ step: 'sing', seconds: 0 });
    while (voice.length < frameCount) {
      await nextTick(signal);
      if (player?.getPlayerState() === 1) {
        player.pauseVideo();
        throw new Error('Во время напева клип должен быть на паузе. Повтори попытку.');
      }
      const elapsed = (performance.now() - begin) / 1000;
      if (elapsed < (voice.length + 1) / framesPerSecond) continue;
      if (elapsed > voice.length / framesPerSecond + 0.5) throw new Error('Запись прервалась. Оставь вкладку игры открытой и повтори.');
      mic.getFloatTimeDomainData(samples);
      const pitch = vocalPitch(samples, context.sampleRate);
      voice.push(pitch);
      const level = Math.min(1, Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length) * 10);
      progress({ step: 'sing', seconds: voice.length / framesPerSecond, level });
    }
    checkVoice(voice);
    return { music, voice };
  } finally {
    signal.removeEventListener('abort', close);
    close();
  }
}
