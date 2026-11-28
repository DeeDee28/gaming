import type { PowerRank } from './power-levels';

export type Source={title:string;url:string};
export type Character={id:string;name:string;universe:string;form:string;intro:string;summary:string;powerExample:string;feats:[string,string];tags:string[];rating:number;powerRank:PowerRank;sources:Source[];caveat:string;special?:string};
export type Matchup={a:string;b:string;winner:string|null;summary:string;sources:Source[];forms?:string;kind?:string;status?:string};
