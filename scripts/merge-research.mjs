import { readFile,writeFile } from 'node:fs/promises';
const files=process.argv.slice(2);
if(files.length!==3)throw new Error('Pass the three researched JSON source files.');
const sets=await Promise.all(files.map(async f=>JSON.parse(await readFile(f,'utf8'))));
const characters=sets.flatMap(s=>s.characters).map(c=>({...c,special:Array.isArray(c.special)?c.special.join(','):c.special}));
const matchups=sets.flatMap(s=>s.matchups??[]).map(m=>({a:m.a??m.ids[0],b:m.b??m.ids[1],winner:m.winner??null,kind:m.kind??'discussion',status:m.status??'Спорная пара',summary:m.summary+(m.caveat?' '+m.caveat:''),sources:m.sources,...(m.forms?{forms:m.forms}:{})}));
if(characters.length!==72||new Set(characters.map(c=>c.id)).size!==72)throw new Error('Expected 72 unique anime fighters.');
await writeFile('data/research.json',JSON.stringify({methodology:sets[0].methodology,characters,matchups},null,2)+'\n');
console.log(JSON.stringify({characters:characters.length,matchups:matchups.length}));
