import catalog from './openings-catalog.json';
import musicReleases from './openings-music.json';
import listeningSnapshot from './openings-listeners.json';
import billboardSnapshot from './openings-billboard-japan.json';
import type { Source } from './types';

export type OpeningRank = 'S' | 'A' | 'B' | 'C' | 'D' | 'F';
type MusicRelease = { videoId:string; channel:string; kind:'mv'|'audio'|'lyrics'; views:number|null; checkedOn?:string };
type LastFmStats = { url:string; listeners:number; scrobbles:number; checkedOn?:string };
type BillboardJapan = { weekly?: {rank:number;date:string}; annual?: {rank:number;year:number} };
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
  lastFm?: LastFmStats;
  billboardJapan?: BillboardJapan;
  reach: string;
  culture: string;
  production: string;
  series: string;
  aura: {label:string; explanation:string; score:number};
  rank: OpeningRank;
  sources: Source[];
};

const releases = musicReleases as Record<string,MusicRelease>;
const listeners: Partial<Record<string,LastFmStats>> = listeningSnapshot.tracks;
const billboard: Partial<Record<string,BillboardJapan>> = billboardSnapshot;
export const openings:Opening[] = catalog.map(clip=>({
  ...clip,rank:clip.rank as OpeningRank,musicRelease:releases[clip.id],lastFm:listeners[clip.id],billboardJapan:billboard[clip.id],
}));
export const openingIds = openings.map(opening=>opening.id);
export const openingById = new Map(openings.map(opening=>[opening.id,opening]));
export const viewSnapshotDate = '28.11.2026';
export const listenerSnapshotDate = listeningSnapshot.checkedOn;
export const musicReleaseLabels = {mv:'Музыкальный клип',audio:'Официальное аудио',lyrics:'Официальное видео с текстом'};
export const watchUrl = (videoId:string) => `https://www.youtube.com/watch?v=${videoId}`;
export const thumbnailUrl = (videoId:string) => `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
export function billboardStreamingUrl(period:string|number): string {
  const base='https://www.billboard-japan.com/charts/detail';
  if(typeof period==='number') return `${base}?a=stsongs_year&year=${period}`;
  const [year,month,day]=period.split('-');
  return `${base}?a=stsongs&year=${year}&month=${month}&day=${day}`;
}

const ranks: OpeningRank[] = ['F','D','C','B','A','S'];
function percentiles(counts:number[]): Map<number,number> {
  counts.sort((a,b)=>a-b);
  const scores = new Map<number,number>();
  for (const [i,count] of counts.entries()) {
    if (!scores.has(count)) scores.set(count,Math.round(10000*i/Math.max(1,counts.length-1)));
  }
  return scores;
}

const videoPercentiles = percentiles(openings.flatMap(({musicRelease})=>musicRelease.views===null?[]:[musicRelease.views]));
const listenerPercentiles = percentiles(openings.flatMap(opening=>opening.lastFm?[opening.lastFm.listeners]:[]));

export const openingComparisonReasons = {
  rank:'У победителя выше общий ранг в разборе.',
  aura:'Общие ранги совпали. Победил клип с более высокой оценкой ауры.',
  audience:'Ранг и аура совпали. Победил опенинг с более высоким средним местом в колоде по просмотрам на YouTube и слушателям на Last.fm.',
  views:'Ранг и аура совпали. Для этой пары доступно сравнение по просмотрам официальных роликов на YouTube.',
  listeners:'Ранг и аура совпали. Для этой пары доступно сравнение по числу слушателей на Last.fm.',
};

export function compareOpenings(left:Opening,right:Opening):{winner:0|1;reason:keyof typeof openingComparisonReasons}|null {
  const rank = ranks.indexOf(left.rank)-ranks.indexOf(right.rank);
  if(rank) return {winner:rank>0?0:1,reason:'rank'};
  const aura = left.aura.score-right.aura.score;
  if(aura) return {winner:aura>0?0:1,reason:'aura'};
  const leftViews=left.musicRelease.views;
  const rightViews=right.musicRelease.views;
  const listeners=left.lastFm&&right.lastFm ? left.lastFm.listeners-right.lastFm.listeners : null;
  if(leftViews!==null&&rightViews!==null&&left.lastFm&&right.lastFm) {
    const videoLead=(videoPercentiles.get(leftViews)??0)-(videoPercentiles.get(rightViews)??0);
    const listenerLead=(listenerPercentiles.get(left.lastFm.listeners)??0)-(listenerPercentiles.get(right.lastFm.listeners)??0);
    const lead=videoLead+listenerLead;
    return lead ? {winner:lead>0?0:1,reason:'audience'} : null;
  }
  if(listeners) return {winner:listeners>0?0:1,reason:'listeners'};
  const reach=leftViews!==null&&rightViews!==null ? leftViews-rightViews : 0;
  if(reach) return {winner:reach>0?0:1,reason:'views'};
  return null;
}
