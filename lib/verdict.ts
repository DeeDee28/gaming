import { characters, matchups } from '../data/characters';
import type { Source } from '../data/types';
export type Verdict={winner:string|null;title:string;kind:string;summary:string;sources:Source[];note:string};
export function communityVerdict(a:string,b:string):Verdict {
  const first=characters.find(c=>c.id===a)!;const second=characters.find(c=>c.id===b)!;
  if(a===b) return {winner:null,title:'Равные условия',kind:'Зеркальная пара',summary:'Один персонаж в одной версии. Преимущество зависит от условий боя и ваших аргументов.',sources:first.sources,note:'Решение игроков остаётся в силе.'};
  const direct=matchups.find(m=>(m.a===a&&m.b===b)||(m.a===b&&m.b===a));
  if(direct && direct.kind!=='related-discussion') return {winner:direct.winner,title:direct.winner?characters.find(c=>c.id===direct.winner)!.name:direct.status||'Спорная пара',kind:'Обсуждения сообщества',summary:direct.summary,sources:direct.sources,note:'Сводка выбранных обсуждений, а не опрос всех фанатов. Версии и условия могут отличаться; ссылки позволяют проверить аргументы.'};
  const special=[first.special,second.special].filter(Boolean).join(',');
  if(special && (first.universe!==second.universe || /uncapped|limited-feats/.test(special))) return {winner:null,title:'Всё решают условия боя',kind:'Оценка по профилям',summary:`У этой пары нельзя надёжно выбрать победителя по одной шкале силы. ${first.special?first.name+': '+(first.caveat||first.summary):''} ${second.special?second.name+': '+(second.caveat||second.summary):''}`,sources:[...first.sources,...second.sources,...(direct?.sources??[])],note:'Прямого согласованного вердикта о выбранных версиях нет. Уточните, как взаимодействуют особые способности. Это редакционная сводка источников.'};
  const difference=first.rating-second.rating; const close=Math.abs(difference)<8;
  const winner=close?null:(difference>0?a:b);
  return {winner,title:winner?characters.find(c=>c.id===winner)!.name:'Однозначного фаворита нет',kind:'Оценка по профилям',
    summary:close ? 'По собранным профилям уровни близки или плохо сопоставимы. Специальные техники, скорость и условия встречи могут решить исход.' : `По нашей сводной шкале масштаба силы преимущество у ${difference>0?first.name:second.name}. ${difference>0?first.summary:second.summary}`,
    sources:[...first.sources,...second.sources],note:'Прямой консенсус этой пары не найден. Это редакционная оценка по источникам, не голосование сообщества. Особые способности могут изменить исход.'};
}
