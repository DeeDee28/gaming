import starts from './chorus-starts.json';
import type { Opening } from './openings';
import { chorusSeconds } from '../lib/vocal-score';

// Offsets target the TV edits. Different uploads can have additional bumpers,
// so the singer can audition the cue and fine-tune it before recording.
const releaseCues: Record<string,number> = {
  'mixed-nuts':66, 'peace-sign':64, clattanoia:51, kaibutsu:37,
  'kyouran-hey-kids':55, datenshi:30, 'rise-shield':58, mellow:70,
  'song-of-the-dead':40, 'chitty-chitty-bang-bang':29, 'odd-future':47,
  souvenir:75, 'dark-crow':74, 'change-bleach':71, 'kick-back':66,
  yuusha:68, 'we-are':86, 'spin-jojo':80, 'gold-ranking':77, 'kaiju-orb':89,
};

export function chorusStart(opening: Opening, release = false) {
  if (release && releaseCues[opening.id]) return releaseCues[opening.id];
  const cue = (starts as Record<string, number>)[opening.id] ?? Math.round(opening.durationSeconds * 0.62);
  return Math.max(0, Math.min(cue, opening.durationSeconds - chorusSeconds - 1));
}
