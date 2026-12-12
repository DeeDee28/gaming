export const chorusSeconds = 8;
export const framesPerSecond = 10;
export const frameCount = chorusSeconds * framesPerSecond;

// Each 100 ms of music is a 12-bin pitch-class profile. The vocal track uses
// quarter-semitone MIDI units, with zero for breath, consonants and silence.
export type VocalTake = { music: string; voice: number[] };

const silentFrame = '000000000000';

function parseMusic(music: string) {
  if (typeof music !== 'string' || music.length !== frameCount * 12 || /[^0-9a-f]/.test(music)) {
    throw new Error('Не удалось прочитать мелодию припева.');
  }
  const frames: number[][] = [];
  let usable = 0;
  for (let i = 0; i < music.length; i += 12) {
    const encoded = music.slice(i, i + 12);
    const profile = Array.from(encoded, value => parseInt(value, 16) / 15);
    if (encoded !== silentFrame) {
      if (!encoded.includes('f') || profile.reduce((sum, value) => sum + value, 0) > 6) {
        throw new Error('В припеве слишком много шума. Повтори прослушивание.');
      }
      usable++;
    }
    frames.push(profile);
  }
  if (usable < frameCount * 0.55) {
    throw new Error('Плохо слышно клип. Прибавь громкость или выбери звук вкладки.');
  }
  return frames;
}

export function checkMusic(music: string) {
  parseMusic(music);
}

export function checkVoice(voice: number[]) {
  if (!Array.isArray(voice) || voice.length !== frameCount ||
      !voice.every(pitch => Number.isInteger(pitch) && (pitch === 0 || (pitch >= 120 && pitch <= 360)))) {
    throw new Error('Не удалось прочитать высоту голоса.');
  }
  if (voice.filter(Boolean).length < frameCount * 0.38) {
    throw new Error('Слишком мало голоса. Пропой фрагмент целиком, можно на «м-м-м».');
  }
}

function affinity(profile: number[], pitch: number) {
  const note = Math.round(pitch);
  const base = note % 12;
  const neighbor = (base + (pitch >= note ? 1 : 11)) % 12;
  const other = (base + (pitch >= note ? 11 : 1)) % 12;
  const distance = Math.abs(pitch - note);
  return Math.max(
    profile[base] * (1 - 0.4 * distance),
    profile[neighbor] * (0.4 + 0.8 * distance),
    profile[other] * 0.4,
  );
}

// Banded time warping allows a slightly early/late entrance, but charges for
// rushing, stretching a single note, or skipping beats to fit the reference.
function alignedScore(music: number[][], voice: number[], transpose: number) {
  const width = 6;
  const n = music.length;
  let previous = new Float64Array(n + 1).fill(Infinity);
  let current = new Float64Array(n + 1);
  previous[0] = 0;
  for (let i = 1; i <= n; i++) {
    current.fill(Infinity);
    const pitch = voice[i - 1] / 4 + transpose;
    for (let j = Math.max(1, i - width); j <= Math.min(n, i + width); j++) {
      const similarity = voice[i - 1] ? affinity(music[j - 1], pitch) : 0;
      const cost = voice[i - 1] ? 1 - similarity : 0.6;
      const advance = Math.min(previous[j - 1], previous[j] + 0.27, current[j - 1] + 0.27);
      current[j] = advance + cost + Math.abs(i - j) * 0.014;
    }
    [current, previous] = [previous, current];
  }
  return Math.max(0, 1 - previous[n] / n);
}

export function scoreVocalTake(take: VocalTake) {
  const music = parseMusic(take?.music);
  checkVoice(take.voice);
  const voiced = take.voice.filter(Boolean);
  let best = 0;
  for (let key = 0; key < 12; key += 0.5) {
    best = Math.max(best, alignedScore(music, take.voice, key));
  }
  // A static drone over the tonic can match the accompaniment for a long time.
  const center = [...voiced].sort((a, b) => a - b)[Math.floor(voiced.length / 2)];
  const changing = voiced.filter(p => Math.abs(p - center) >= 4).length / voiced.length;
  const movement = 0.38 + 0.62 * Math.min(1, changing / 0.25);
  return Math.round(100 * best * movement * Math.min(1, voiced.length / (frameCount * 0.8)));
}
