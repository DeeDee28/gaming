import research from './research.json';
import { prime } from './prime';
import { rankFor } from './power-levels';
import { powerExamples } from './power-examples';
import { expandedFighters, originalWorks } from './expansion';
import imageCredits from './images.json';
import type { Character, Matchup, Source } from './types';
const powerWiki:Record<string,string>={naruto:'Узумаки_Наруто',sasuke:'Учиха_Саске',kakashi:'Хатаке_Какаши'};
const peakRatings: Record<string,number> = {
  naruto:87,kakashi:84,itachi:71,yuji:65,goku:98,vegeta:97,frieza:100,cell:91,buu:96,piccolo:96,
  saitama:99,garou:98,genos:77,tatsumaki:80,bang:68,tanjiro:41,zenitsu:35,giyu:39,
  allmight:69,allforone:67,asta:84,yuno:82,yami:80,noelle:77,mereoleona:80,
  acnologia:90,natsu:79,erza:77,alphonse:36,father:76,
};
const laterSources: Record<string,[string,string]> = {
  yuji:['VIZ · Jujutsu Kaisen Modulo','https://www.viz.com/shonenjump/chapters/jujutsu-kaisen-modulo'],
  saitama:['VIZ · бой на Ио, глава 168','https://www.viz.com/shonenjump/one-punch-man-chapter-168/chapter/25406'],
  deku:['VIZ · Gearshift и Fa Jin, глава 369','https://www.viz.com/shonenjump/my-hero-academia-chapter-369/chapter/25634'],
  garou:['One-Punch Man Wiki · космическая форма и бой на Ио','https://onepunchman.fandom.com/wiki/Garou'],
  inosuke:['Kimetsu no Yaiba Wiki · Иноскэ','https://kimetsu-no-yaiba.fandom.com/wiki/Inosuke_Hashibira'],
};
for (const id of ['goku','vegeta','frieza','piccolo']) laterSources[id] = ['VIZ · Dragon Ball Super','https://www.viz.com/shonenjump/chapters/dragon-ball-super'];
for (const id of ['asta','yami','yuno','noelle','mereoleona']) laterSources[id] = ['VIZ · финальная арка Black Clover','https://www.viz.com/shonenjump/chapters/black-clover'];
const scaleSources: Record<string,Source> = {
  goku:{title:'Dragon Ball Official · Гоку остановил атаку на Землю',url:'https://en.dragon-ball-official.com/news/01_689.html'},
  vegeta:{title:'Dragon Ball Official · луч Вегеты в бою на Земле',url:'https://en.dragon-ball-official.com/news/01_3929.html'},
  frieza:{title:'Dragon Ball Official · гибель Намека',url:'https://en.dragon-ball-official.com/news/01_3864.html'},
  piccolo:{title:'Dragon Ball Official · Пикколо разрушает Луну',url:'https://en.dragon-ball-official.com/news/01_1178.html'},
  deku:{title:'VIZ · финальный удар Мидории, глава 423',url:'https://www.viz.com/shonenjump/my-hero-academia-chapter-423/chapter/42810'},
};
const originalCharacters:Character[] = research.characters.map(c=>{
  const [form,intro,first,second,caveat] = prime[c.id];
  const sources: Source[] = [...c.sources];
  if (laterSources[c.id]) {
    const [title,url] = laterSources[c.id];
    sources.push({title,url});
  }
  if (scaleSources[c.id]) sources.push(scaleSources[c.id]);
  if (powerWiki[c.id]) sources.push({title:'Characters Power · профиль нескольких форм',url:'https://characters-power.fandom.com/ru/wiki/'+encodeURIComponent(powerWiki[c.id])});
  const rating = peakRatings[c.id]??c.rating;
  return {...c,form,intro,summary:intro,powerExample:powerExamples[c.id],feats:[first,second],caveat,rating,powerRank:rankFor(rating),sources};
});
const characterImages=imageCredits as Record<string,{sourceUrl:string}>;
const newCharacters:Character[]=expandedFighters.map(fighter=>{
  const {id,universe,name,form,summary,feat,attack,defense,rating,source}=fighter;
  const sources=[originalWorks[universe],source,characterImages[id]&&{title:'MyAnimeList · профиль персонажа',url:characterImages[id].sourceUrl}];
  return {id,universe,name,form,summary,intro:summary,powerExample:feat,feats:[attack[1],defense[1]],
    tags:[attack[0],defense[0]],caveat:'',rating,powerRank:rankFor(rating),
    sources:[...new Map(sources.filter((item): item is Source=>!!item).map(item=>[item.url,item])).values()]};
});
export const characters=[...originalCharacters,...newCharacters];
export const matchups:Matchup[] = research.matchups;
export const byId = new Map(characters.map(c=>[c.id,c]));
