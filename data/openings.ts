import catalog from './openings-catalog.json';
import type { Source } from './types';

export type OpeningRank = 'S' | 'A' | 'B' | 'C' | 'D' | 'F';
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
  views: number;
  reach: string;
  culture: string;
  production: string;
  series: string;
  aura: {label:string; explanation:string; score:number};
  rank: OpeningRank;
  sources: Source[];
};

export const openings = catalog as Opening[];
export const openingIds = openings.map(opening=>opening.id);
export const openingById = new Map(openings.map(opening=>[opening.id,opening]));
export const viewSnapshotDate = '28.11.2026';
export const watchUrl = (videoId:string) => `https://www.youtube.com/watch?v=${videoId}`;
export const thumbnailUrl = (videoId:string) => `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
