import { mkdir, writeFile, readFile } from 'node:fs/promises';

const roster = [
  ['naruto','Naruto Uzumaki','Naruto_Uzumaki'], ['sasuke','Sasuke Uchiha','Sasuke_Uchiha'],
  ['kakashi','Kakashi Hatake','Kakashi_Hatake'], ['sakura','Sakura Haruno','Sakura_Haruno'],
  ['madara','Madara Uchiha','Madara_Uchiha'], ['itachi','Itachi Uchiha','Itachi_Uchiha'],
  ['luffy','Luffy','Luffy_Monkey_D'], ['zoro','Zoro','Zoro_Roronoa'],
  ['sanji','Sanji','Sanji'], ['kaido','Kaido','Kaidou'], ['bigmom','Charlotte Linlin','Linlin_Charlotte'],
  ['shanks','Shanks','Shanks'], ['ichigo','Ichigo Kurosaki','Ichigo_Kurosaki'],
  ['aizen','Sousuke Aizen','Sousuke_Aizen'], ['kenpachi','Kenpachi Zaraki','Kenpachi_Zaraki'],
  ['rukia','Rukia Kuchiki','Rukia_Kuchiki'], ['byakuya','Byakuya Kuchiki','Byakuya_Kuchiki'],
  ['yhwach','Yhwach','Yhwach'], ['gojo','Satoru Gojou','Satoru_Gojou'],
  ['sukuna','Sukuna Ryoumen','Sukuna_Ryoumen'], ['yuji','Yuuji Itadori','Yuuji_Itadori'],
  ['yuta','Yuuta Okkotsu','Yuuta_Okkotsu'], ['maki','Maki Zenin','Maki_Zenin'],
  ['toji','Touji Fushiguro','Touji_Fushiguro'], ['goku','Gokuu Son','Gokuu_Son'],
  ['vegeta','Vegeta','Vegeta'], ['frieza','Frieza','Freeza'], ['cell','Cell','Cell'],
  ['buu','Majin Buu','Majin_Buu'], ['piccolo','Piccolo','Piccolo'],
  ['gon','Gon Freecss','Gon_Freecss'], ['killua','Killua Zoldyck','Killua_Zoldyck'],
  ['kurapika','Kurapika','Kurapika'], ['hisoka','Hisoka','Hisoka_Morow'],
  ['chrollo','Chrollo Lucilfer','Chrollo_Lucilfer'], ['meruem','Meruem','Meruem'],
  ['saitama','Saitama','Saitama'], ['genos','Genos','Genos'], ['garou','Garou','Garou'],
  ['tatsumaki','Tatsumaki','Tatsumaki'], ['boros','Boros','Boros'], ['bang','Bang','Bang'],
  ['tanjiro','Tanjirou Kamado','Tanjirou_Kamado'], ['nezuko','Nezuko Kamado','Nezuko_Kamado'],
  ['zenitsu','Zenitsu Agatsuma','Zenitsu_Agatsuma'], ['inosuke','Inosuke Hashibira','Inosuke_Hashibira'],
  ['giyu','Giyuu Tomioka','Giyuu_Tomioka'], ['muzan','Muzan Kibutsuji','Muzan_Kibutsuji'],
  ['deku','Izuku Midoriya','Izuku_Midoriya'], ['bakugo','Katsuki Bakugou','Katsuki_Bakugou'],
  ['todoroki','Shouto Todoroki','Shouto_Todoroki'], ['allmight','All Might','All_Might'],
  ['shigaraki','Tomura Shigaraki','Tomura_Shigaraki'], ['allforone','All For One','All_For_One'],
  ['asta','Asta','Asta'], ['yuno','Yuno','Yuno'], ['yami','Yami Sukehiro','Yami_Sukehiro'],
  ['noelle','Noelle Silva','Noelle_Silva'], ['mereoleona','Mereoleona Vermillion','Mereoleona_Vermillion'],
  ['julius','Julius Novachrono','Julius_Novachrono'],
  ['natsu','Natsu Dragneel','Natsu_Dragneel'], ['lucy','Lucy Heartfilia','Lucy_Heartfilia'],
  ['erza','Erza Scarlet','Erza_Scarlet'], ['gray','Gray Fullbuster','Gray_Fullbuster'],
  ['gildarts','Gildarts Clive','Gildarts_Clive'], ['acnologia','Acnologia','Acnologia'],
  ['edward','Edward Elric','Edward_Elric'], ['alphonse','Alphonse Elric','Alphonse_Elric'],
  ['mustang','Roy Mustang','Roy_Mustang'], ['scar','Scar','Scar'],
  ['kingbradley','King Bradley','King_Bradley'], ['father','Father','Homunculus']
];
const verifiedPages={
  goku:'https://myanimelist.net/character/246/Gokuu_Son',
  boros:'https://myanimelist.net/character/108235/Boros',
  father:'https://myanimelist.net/character/15542/Homunculus',
  buu:'https://www.espinof.com/anime/anime-dragon-ball-z-regresa-a-tele-su-ultima-saga-tenemos-fecha-estreno-para-saga-majin-buu-censura-hd'
};
const wait = ms => new Promise(r=>setTimeout(r,ms));
await mkdir('public/characters',{recursive:true});
await mkdir('data',{recursive:true});
let images={};
try { images=JSON.parse(await readFile('data/images.json','utf8')); } catch {}
async function get(url) {
 for(let attempt=0;attempt<3;attempt++) {
  try { const r=await fetch(url,{signal:AbortSignal.timeout(15000),headers:{'User-Agent':'Mozilla/5.0'}}); if(r.ok)return r; if(r.status===429){await wait(8000);continue;} throw Error(`HTTP ${r.status}`); }
  catch(e){if(attempt===2)throw e; await wait(2000);}
 }
 throw Error('Unavailable');
}
for(const [id,q,slug] of roster) {
 if(images[id])continue;
 try {
  const html=await (await get('https://myanimelist.net/character.php?q='+encodeURIComponent(q)+'&cat=character')).text();
  const links=[...html.matchAll(/href="(https:\/\/myanimelist.net\/character\/[^"#?]+)"/g)].map(m=>m[1]);
  const page=verifiedPages[id]??links.find(u=>u.endsWith('/'+slug));
  if(!page)throw Error('No exact character: '+JSON.stringify([...new Set(links)].slice(0,5)));
  await wait(500);
  const profile=id==='buu'?'':await (await get(page)).text();
  const img=id==='buu'?'https://i.blogs.es/06e537/dragon-ball/1200_900.jpeg':profile.match(/property="og:image" content="([^"]+)"/)?.[1];
  if(!img||(id!=='buu'&&!img.includes('/images/characters/')))throw Error('No character image');
  const r=await get(img); const data=Buffer.from(await r.arrayBuffer());
  const type=r.headers.get('content-type');
  if(!type?.startsWith('image/')||data.length<2000)throw Error('Invalid image');
  const ext=type.includes('png')?'png':type.includes('webp')?'webp':'jpg';
  await writeFile('public/characters/'+id+'.'+ext,data);
  images[id]={src:'/characters/'+id+'.'+ext,sourceUrl:page,imageUrl:img,credit:id==='buu'?'Toei Animation / Espinof':'MyAnimeList / соответствующие правообладатели аниме',bytes:data.length,mime:type};
  await writeFile('data/images.json',JSON.stringify(images,null,2)+'\n');
  console.log(id+' OK '+data.length+' '+page);
 }catch(e){console.error(id+' FAILED '+e.message);}
 await wait(700);
}
console.log('Total '+Object.keys(images).length+'/'+roster.length);
