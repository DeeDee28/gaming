import research from './research.json';
import type { Character, Matchup } from './types';
const powerWiki:Record<string,string>={naruto:'Узумаки_Наруто',sasuke:'Учиха_Саске',kakashi:'Хатаке_Какаши'};
export const characters:Character[] = research.characters.map(c=>({...c,sources:[...c.sources,...(powerWiki[c.id]?[{title:'Characters Power · профиль нескольких форм (API проверен)',url:'https://characters-power.fandom.com/ru/wiki/'+encodeURIComponent(powerWiki[c.id])}]:[])]}));
export const matchups:Matchup[] = research.matchups;
