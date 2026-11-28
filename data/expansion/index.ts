import ninjaPirates from './ninja-pirates.json';
import powerHunters from './power-hunters.json';
import academiesGuilds from './academies-guilds.json';
import chainsaw from './chainsaw.json';
import jojo from './jojo.json';
import attackOnTitan from './attack-on-titan.json';
import tokyoGhoul from './tokyo-ghoul.json';
import yuYuHakusho from './yu-yu-hakusho.json';
import type { TechniqueLevel } from '../power-levels';
import type { Source } from '../types';

type ExpansionFighter = {
  id:string;
  universe:string;
  name:string;
  searchName:string;
  rating:number;
  form:string;
  summary:string;
  feat:string;
  attack:[name:string,scene:string];
  defense:[name:string,scene:string];
  scale:[attack:TechniqueLevel['level'],defense:TechniqueLevel['level']];
  source?:Source;
};

export const expandedFighters = [
  ...ninjaPirates, ...powerHunters, ...academiesGuilds,
  ...chainsaw, ...jojo, ...attackOnTitan, ...tokyoGhoul, ...yuYuHakusho,
] as ExpansionFighter[];

export const originalWorks: Record<string,Source> = {
  naruto:{title:'VIZ · Naruto',url:'https://www.viz.com/naruto'},
  onepiece:{title:'VIZ · One Piece',url:'https://www.viz.com/one-piece'},
  bleach:{title:'VIZ · Bleach',url:'https://www.viz.com/bleach'},
  jjk:{title:'VIZ · Jujutsu Kaisen',url:'https://www.viz.com/jujutsu-kaisen'},
  dragonball:{title:'VIZ · Dragon Ball Super',url:'https://www.viz.com/dragon-ball-super'},
  hxh:{title:'VIZ · Hunter × Hunter',url:'https://www.viz.com/hunter-x-hunter'},
  opm:{title:'VIZ · One-Punch Man',url:'https://www.viz.com/one-punch-man'},
  demonslayer:{title:'VIZ · Demon Slayer',url:'https://www.viz.com/demon-slayer-kimetsu-no-yaiba'},
  mha:{title:'VIZ · My Hero Academia',url:'https://www.viz.com/my-hero-academia'},
  blackclover:{title:'VIZ · Black Clover',url:'https://www.viz.com/black-clover'},
  fairytail:{title:'Kodansha · Fairy Tail',url:'https://kodansha.us/series/fairy-tail/'},
  fma:{title:'VIZ · Fullmetal Alchemist',url:'https://www.viz.com/fullmetal-alchemist'},
  chainsaw:{title:'VIZ · Chainsaw Man',url:'https://www.viz.com/shonenjump/chapters/chainsaw-man'},
  jojo:{title:'VIZ · JoJo’s Bizarre Adventure',url:'https://www.viz.com/jojo-s-bizarre-adventure'},
  aot:{title:'Kodansha · Attack on Titan',url:'https://kodansha.us/series/attack-on-titan/'},
  tokyoghoul:{title:'VIZ · Tokyo Ghoul',url:'https://www.viz.com/tokyo-ghoul'},
  yuyuhakusho:{title:'VIZ · YuYu Hakusho',url:'https://www.viz.com/yuyu-hakusho'},
};
