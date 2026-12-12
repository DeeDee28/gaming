import { openings } from '../data/openings';

export type OpeningRotation = { seen: string[]; recent: string[] };

const recentLimit = 12;
const relatedSeries: Record<string, string> = {
  'Naruto Shippuden': 'Naruto',
  'Bleach: Thousand-Year Blood War': 'Bleach',
  'Code Geass: Lelouch of the Rebellion R2': 'Code Geass: Lelouch of the Rebellion',
  'Mob Psycho 100 II': 'Mob Psycho 100',
  'Mob Psycho 100 III': 'Mob Psycho 100',
  'Mobile Suit Gundam: The Witch from Mercury': 'Mobile Suit Gundam',
  'Mobile Suit Gundam: Iron-Blooded Orphans': 'Mobile Suit Gundam',
  'Steel Ball Run: JoJo’s Bizarre Adventure': 'JoJo’s Bizarre Adventure',
};
const choices = openings.map(({ id, anime, artist, year }) => ({
  id,
  year,
  series: relatedSeries[anime] ?? anime,
  artists: artist.split(/\s+(?:feat\.|×)\s+|:/i).map(name => name.trim().toLowerCase()),
}));
const choiceById = new Map(choices.map(choice => [choice.id, choice]));
type Choice = (typeof choices)[number];

function prefer(pool: Choice[], check: (choice: Choice) => boolean): Choice[] {
  const preferred = pool.filter(check);
  return preferred.length ? preferred : pool;
}

function preferDifferent(pool: Choice[], played: Choice[]): Choice[] {
  const series = new Set(played.map(choice => choice.series));
  const artists = new Set(played.flatMap(choice => choice.artists));
  const differentSeries = prefer(pool, choice => !series.has(choice.series));
  return prefer(differentSeries, choice => !choice.artists.some(artist => artists.has(artist)));
}

export function drawOpening(
  rotation: OpeningRotation | undefined,
  matchIds: string[],
  opponentId: string | null,
): { id: string; rotation: OpeningRotation } {
  const match = new Set(matchIds);
  const available = choices.filter(choice => !match.has(choice.id));
  if (!available.length) throw new Error('В колоде закончились карты.');

  const seen = new Set(rotation?.seen ?? matchIds);
  const recent = rotation?.recent ?? [...match].slice(-recentLimit);
  let pool = available.filter(choice => !seen.has(choice.id));
  if (!pool.length) {
    seen.clear();
    pool = available;
  }

  const recentIds = new Set(recent);
  pool = prefer(pool, choice => !recentIds.has(choice.id));
  const opponent = opponentId ? choiceById.get(opponentId) : undefined;
  if (opponent) pool = preferDifferent(pool, [opponent]);
  pool = preferDifferent(pool, choices.filter(choice => match.has(choice.id)));
  pool = preferDifferent(pool, choices.filter(choice => recentIds.has(choice.id)));
  if (opponent) pool = prefer(pool, choice => Math.abs(choice.year - opponent.year) >= 3);

  const index = crypto.getRandomValues(new Uint32Array(1))[0] % pool.length;
  const { id } = pool[index];
  return { id, rotation: { seen: [...seen, id], recent: [...recent, id].slice(-recentLimit) } };
}
