// Research helper: public MediaWiki API, no runtime dependency or automatic rating changes.
import {mkdir,writeFile} from 'node:fs/promises';
const titles=process.argv.slice(2);
if(!titles.length)throw new Error('Provide exact Characters Power page titles, e.g. "Узумаки Наруто".');
const results=[];
for(const title of titles){
  const url=new URL('https://characters-power.fandom.com/ru/api.php');
  url.search=new URLSearchParams({action:'parse',page:title,prop:'wikitext|revid',format:'json',redirects:'1'}).toString();
  try{
    const response=await fetch(url,{signal:AbortSignal.timeout(12000),headers:{'User-Agent':'ShonenClashResearch/1.0 (personal fan project)'}});
    if(!response.ok)throw new Error(`HTTP ${response.status}`);
    const data=await response.json();if(data.error)throw new Error(data.error.info);
    const raw=data.parse.wikitext['*'];
    const plain=raw.replace(/<ref[\s\S]*?<\/ref>/g,'').replace(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/g,'$1').replace(/<[^>]+>/g,'').replace(/'{2,}/g,'');
    const fields={};
    for(const label of ['Уровень сил','Разрушительный потенциал','Скорость','Прочность','Диапазон']){
      const line=plain.split('\n').find(line=>line.trim().startsWith(label+':'));
      if(line)fields[label]=line.slice(line.indexOf(':')+1).trim().slice(0,180);
    }
    results.push({title:data.parse.title,revision:data.parse.revid,sourceUrl:`https://characters-power.fandom.com/ru/wiki/${encodeURIComponent(data.parse.title.replaceAll(' ','_'))}`,fields,reviewRequired:true});
    console.log(JSON.stringify({title:data.parse.title,revision:data.parse.revid,fields}));
  }catch(error){console.log(JSON.stringify({title,error:error.message}));}
}
await mkdir('outputs',{recursive:true});await writeFile('outputs/wiki-candidates.json',JSON.stringify({checkedAt:new Date().toISOString(),note:'Review form alignment before importing. These are wiki tier labels, not votes.',results},null,2));
