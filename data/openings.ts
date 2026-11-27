import catalog from './openings-catalog.json';
import musicReleases from './openings-music.json';
import type { Source } from './types';

export type OpeningRank = 'S' | 'A' | 'B' | 'C' | 'D' | 'F';
type MusicRelease = { videoId:string; channel:string; kind:'mv'|'audio'|'lyrics'; views:number };
export type Opening = {
  id: string;
  title: string;
  artist: string;
  anime: string;
  season: string;
  year: number;
  videoId: string;
  channel: string;
  durationSeconds: number;
  musicRelease: MusicRelease;
  reach: string;
  culture: string;
  production: string;
  series: string;
  aura: {label:string; explanation:string; score:number};
  rank: OpeningRank;
  sources: Source[];
};

const releases = musicReleases as Record<string,MusicRelease>;
export const openings:Opening[] = catalog.map(clip=>({
  ...clip,rank:clip.rank as OpeningRank,musicRelease:releases[clip.id],
}));
export const openingIds = openings.map(opening=>opening.id);
export const openingById = new Map(openings.map(opening=>[opening.id,opening]));
export const viewSnapshotDate = '28.11.2026';
export const musicReleaseLabels = {mv:'Музыкальный клип',audio:'Официальное аудио',lyrics:'Официальное видео с текстом'};
export const watchUrl = (videoId:string) => `https://www.youtube.com/watch?v=${videoId}`;
export const thumbnailUrl = (videoId:string) => `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

const ranks: OpeningRank[] = ['F','D','C','B','A','S'];
export const openingComparisonReasons = {
  rank:'У победителя выше общий ранг в разборе.',
  aura:'Общие ранги совпали. Победил клип с более высокой оценкой ауры.',
  views:'Ранг и аура совпали. Победил опенинг, у музыкального релиза которого больше просмотров на дату проверки.',
};

export function compareOpenings(left:Opening,right:Opening):{winner:0|1;reason:keyof typeof openingComparisonReasons}|null {
  const rank = ranks.indexOf(left.rank)-ranks.indexOf(right.rank);
  if(rank) return {winner:rank>0?0:1,reason:'rank'};
  const aura = left.aura.score-right.aura.score;
  if(aura) return {winner:aura>0?0:1,reason:'aura'};
  const reach=left.musicRelease.views-right.musicRelease.views;
  if(reach) return {winner:reach>0?0:1,reason:'views'};
  return null;
}
