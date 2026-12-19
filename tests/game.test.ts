import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import test from 'node:test';
import {createGame,transition} from '../lib/game';
import {universes,allCards} from '../data/universes';
import {characters} from '../data/characters';
import {communityVerdict} from '../lib/verdict';
import {buildRequest,parseAnalysis,type ModelResponse} from '../lib/openai-analysis';
import {techniques} from '../data/techniques';
import {levelLabels,powerLevels,powerRanks,rankFor} from '../data/power-levels';
import {powerExamples} from '../data/power-examples';
import imageCredits from '../data/images.json';
import {billboardStreamingUrl,compareOpenings,openingById,openings,openingIds} from '../data/openings';
import {playbackPosition} from '../lib/opening-playback';
import './vocal.test';
import ratings from '../data/fighter-stats.json';
import {slots,slotScore} from '../data/slots';
function readyGame(mode:'chaos'|'universe'|'openings') {let g=createGame('Хост',mode);g=transition(g,1,{type:'join',name:'Гость'});g=transition(g,0,{type:'start'});if(mode==='universe'){g=transition(g,0,{type:'choose',universe:g.options[0][0]});g=transition(g,1,{type:'choose',universe:g.options[1][0]});}return g;}
test('seventeen universe decks each have at least twenty documented fighters with portraits',()=>{
  assert.equal(universes.length,17);
  assert.equal(new Set(allCards).size,allCards.length);
  assert.deepEqual([...allCards].sort(),characters.map(c=>c.id).sort());
  const pictures=imageCredits as Record<string,{src:string;sourceUrl:string}>;
  for(const world of universes){
    assert.ok(world.cards.length>=20,world.name);
    assert.deepEqual([...world.cards].sort(),characters.filter(c=>c.universe===world.id).map(c=>c.id).sort());
  }
  for(const c of characters){
    assert.ok(c.sources.length>=2&&c.form&&c.summary,c.id);
    assert.ok(pictures[c.id]?.sourceUrl&&existsSync('public'+pictures[c.id].src),c.id);
  }
});
test('each participant receives five unique worlds from the expanded roster',()=>{for(let n=0;n<20;n++){const g=createGame('A','universe');for(const options of g.options){assert.equal(options.length,5);assert.equal(new Set(options).size,5);assert.ok(options.every(u=>universes.some(w=>w.id===u)));}}});
for(const mode of ['chaos','universe','openings'] as const)test(`${mode}: complete five rounds, one discard per player, agreements, reveal and rematch`,()=>{
  let g=readyGame(mode);const seen:string[]=[];
  for(let round=1;round<=5;round++){
    const first=(round-1)%2;assert.equal(g.turn,first);assert.throws(()=>transition(g,1-first,{type:'draw'}));
    g=transition(g,first,{type:'draw'});assert.equal(g.phase,'draw');g=transition(g,1-first,{type:'draw'});assert.equal(g.phase,'debate');
    if(round===1){for(const player of [0,1]){const old=g.cards[player];seen.push(old!);g=transition(g,player,{type:'discard'});assert.notEqual(g.cards[player],old);assert.throws(()=>transition(g,player,{type:'discard'}));}}
    seen.push(...g.cards as string[]);assert.throws(()=>transition(g,0,{type:'ready'}));
    g=transition(g,0,{type:'vote',winner:0});assert.equal(g.phase,'debate');assert.equal(g.scores[0],round-1);
    g=transition(g,1,{type:'vote',winner:1});assert.equal(g.phase,'debate');
    g=transition(g,1,{type:'vote',winner:0});assert.equal(g.phase,'reveal');assert.equal(g.scores[0],round);
    assert.throws(()=>transition(g,1,{type:'vote',winner:0}));assert.equal(g.history.length,round);
    g=transition(g,0,{type:'ready'});assert.equal(g.phase,'reveal');g=transition(g,1,{type:'ready'});
  }
  assert.equal(g.phase,'finished');assert.equal(g.round,5);assert.deepEqual(g.scores,[5,0]);
  if(mode!=='universe')assert.equal(new Set(seen).size,12);
  else for(const used of g.used)assert.equal(new Set(used).size,6);
  g=transition(g,0,{type:'rematch'});assert.equal(g.phase,'finished');g=transition(g,1,{type:'rematch'});assert.equal(g.phase,mode==='universe'?'choose':'draw');assert.deepEqual(g.scores,[0,0]);assert.equal(g.players[0].discarded,false);
});

test('opening players share a timed start, pause, switch and replacement',()=>{
  assert.ok(openings.length>=200);
  assert.equal(openings.length,new Set(openingIds).size);
  assert.equal(openings.length,new Set(openings.map(clip=>clip.videoId)).size);
  assert.equal(openings.length,new Set(openings.map(clip=>clip.musicRelease.videoId)).size);
  assert.deepEqual(openingById.get('idol')?.billboardJapan?.annual,{rank:1,year:2023});
  assert.deepEqual(openingById.get('bbbb')?.billboardJapan?.annual,{rank:1,year:2024});
  assert.equal(openingById.get('battlecry')?.billboardJapan,undefined);
  assert.equal(billboardStreamingUrl(2023),'https://www.billboard-japan.com/charts/detail?a=stsongs_year&year=2023');
  assert.equal(billboardStreamingUrl('2023-04-24'),'https://www.billboard-japan.com/charts/detail?a=stsongs&year=2023&month=04&day=24');
  for(const clip of openings){
    assert.match(clip.videoId,/^[\w-]{11}$/);
    assert.match(clip.musicRelease.videoId,/^[\w-]{11}$/);
    assert.notEqual(clip.musicRelease.videoId,clip.videoId);
    assert.ok(clip.musicRelease.views===null||(Number.isSafeInteger(clip.musicRelease.views)&&clip.musicRelease.views>0));
    if(clip.lastFm){
      assert.match(clip.lastFm.url,/^https:\/\/www\.last\.fm\/music\/.+\/_\/.+/);
      assert.ok(Number.isSafeInteger(clip.lastFm.listeners)&&clip.lastFm.listeners>0);
      assert.ok(Number.isSafeInteger(clip.lastFm.scrobbles)&&clip.lastFm.scrobbles>=clip.lastFm.listeners);
    }
    const {weekly,annual}=clip.billboardJapan??{};
    if(weekly)assert.match(weekly.date,/^\d{4}-\d{2}-\d{2}$/);
    if(annual)assert.ok(Number.isInteger(annual.year)&&annual.year>=2017);
    for(const edition of [weekly,annual])if(edition)assert.ok(Number.isInteger(edition.rank)&&edition.rank>=1&&edition.rank<=100);
    assert.ok(clip.aura.score>=0&&clip.aura.score<=10&&clip.sources.length>=2);
  }
  let game=readyGame('openings');
  assert.throws(()=>transition(game,0,{type:'listen',card:openings[0].id,command:'play'}));
  game=transition(game,0,{type:'draw'});
  game=transition(game,1,{type:'draw'});
  const [left,right]=game.cards as [string,string];
  game=transition(game,0,{type:'listen',card:left,command:'play'},10000);
  assert.deepEqual(game.playback,{card:left,position:0,startsAt:11200,by:0});
  game=transition(game,1,{type:'listen',card:left,command:'pause'},14200);
  assert.equal(playbackPosition(game.playback!,18000),3);
  game=transition(game,0,{type:'listen',card:left,command:'seek',position:21},18500);
  assert.equal(playbackPosition(game.playback!,18900),21);
  assert.equal(game.playback!.startsAt,null);
  game=transition(game,1,{type:'listen',card:left,command:'play'},19000);
  assert.equal(playbackPosition(game.playback!,21200),22);
  game=transition(game,1,{type:'listen',card:left,command:'seek',position:40},21500);
  assert.equal(game.playback!.startsAt,22700);
  assert.equal(playbackPosition(game.playback!,21700),40);
  game=transition(game,1,{type:'listen',card:right,command:'play'},22000);
  assert.deepEqual(game.playback,{card:right,position:0,startsAt:23200,by:1});
  assert.throws(()=>transition(game,0,{type:'listen',card:left,command:'pause'},22500));
  game=transition(game,1,{type:'discard'});
  assert.equal(game.playback,null);
  assert.throws(()=>transition(game,0,{type:'listen',card:right,command:'play'}));
});

test('opening draws favor a different franchise, artist and release period',()=>{
  function against(first:string, candidates:string[]) {
    const game=readyGame('openings');
    game.cards=[first,null];
    game.used=[[first],[]];
    game.turn=1;
    game.openingRotation={seen:openingIds.filter(id=>!candidates.includes(id)),recent:[first]};
    return transition(game,1,{type:'draw'}).cards[1];
  }
  assert.equal(against('scar',['ranbu-no-melody','closer-naruto']),'closer-naruto');
  assert.equal(against('manazashi',['kasukana-hana','closer-naruto']),'closer-naruto');
  assert.equal(against('idol',['skirt-hotel','closer-naruto']),'closer-naruto');
  assert.equal(against('scar',['ranbu-no-melody']),'ranbu-no-melody');
});

test('the room rotates through every opening across rematches and keeps replacements out of circulation',()=>{
  let game=readyGame('openings');
  const dealt:string[]=[];
  function deal(actor:number,type:'draw'|'discard') {
    game=transition(game,actor,{type});
    const id=game.cards[actor]!;
    assert.ok(!dealt.slice(-12).includes(id),id);
    dealt.push(id);
  }
  while(dealt.length<openingIds.length+12) {
    for(let round=1;round<=5;round++) {
      const first=(round-1)%2;
      deal(first,'draw');
      deal(1-first,'draw');
      if(round===1) {
        deal(0,'discard');
        deal(1,'discard');
      }
      game=transition(game,0,{type:'vote',winner:0});
      game=transition(game,1,{type:'vote',winner:0});
      game=transition(game,0,{type:'ready'});
      game=transition(game,1,{type:'ready'});
    }
    game=transition(JSON.parse(JSON.stringify(game)),0,{type:'rematch'});
    game=transition(game,1,{type:'rematch'});
  }
  assert.deepEqual(new Set(dealt.slice(0,openingIds.length)),new Set(openingIds));
  assert.ok(dealt.length>openingIds.length);
});

test('older rooms keep previously dealt openings when leaving and returning to the mode',()=>{
  let game=readyGame('openings');
  game.used=[['idol','battlecry'],['scar']];
  game.phase='finished';
  game=transition(game,0,{type:'change-mode',mode:'chaos'});
  game=transition(game,1,{type:'change-mode',mode:'chaos'});
  assert.deepEqual(game.openingRotation?.seen,['idol','battlecry','scar']);
  game.phase='finished';
  game=transition(game,0,{type:'change-mode',mode:'openings'});
  game=transition(game,1,{type:'change-mode',mode:'openings'});
  game=transition(game,0,{type:'draw'});
  assert.deepEqual(game.openingRotation?.seen,['idol','battlecry','scar',game.cards[0]]);
  assert.equal(new Set(game.openingRotation?.seen).size,4);
});

test('same universe is valid with independent full decks',()=>{let g=createGame('A','universe');g=transition(g,1,{type:'join',name:'B'});g.options=[['naruto'],['naruto']];g=transition(g,0,{type:'start'});g=transition(g,0,{type:'choose',universe:'naruto'});g=transition(g,1,{type:'choose',universe:'naruto'});assert.equal(g.phase,'draw');assert.deepEqual(g.used,[[],[]]);});
test('new fighters are available in both character modes',()=>{
  const chaos=readyGame('chaos');
  chaos.used[0]=allCards.filter(id=>id!=='denji');
  assert.equal(transition(chaos,0,{type:'draw'}).cards[0],'denji');

  let universe=createGame('A','universe');
  universe=transition(universe,1,{type:'join',name:'B'});
  universe.options=[['chainsaw'],['naruto']];
  universe=transition(universe,0,{type:'start'});
  universe=transition(universe,0,{type:'choose',universe:'chainsaw'});
  universe=transition(universe,1,{type:'choose',universe:'naruto'});
  universe=transition(universe,0,{type:'draw'});
  assert.ok(universes.find(world=>world.id==='chainsaw')!.cards.includes(universe.cards[0]!));
  universe.used[1]=universes.find(world=>world.id==='naruto')!.cards.filter(id=>id!=='gaara');
  assert.equal(transition(universe,1,{type:'draw'}).cards[1],'gaara');
});
test('actions are rejected before legal phase and room seats cannot be stolen',()=>{let g=createGame('A','chaos');assert.throws(()=>transition(g,0,{type:'start'}));assert.throws(()=>transition(g,0,{type:'draw'}));g=transition(g,1,{type:'join',name:'B'});assert.throws(()=>transition(g,1,{type:'join',name:'C'}));assert.throws(()=>transition(g,1,{type:'start'}));g=transition(g,0,{type:'start'});assert.throws(()=>transition(g,2,{type:'draw'}));assert.throws(()=>transition(g,0,{type:'choose',universe:'naruto'}));});
test('a replacement clears votes for the previous pair and ends at scoring',()=>{
  const initial=readyGame('chaos');
  const original=JSON.stringify(initial);
  let game=transition(initial,0,{type:'draw'});
  assert.equal(JSON.stringify(initial),original);
  game=transition(game,1,{type:'draw'});
  game=transition(game,0,{type:'vote',winner:0});
  game=transition(game,1,{type:'vote',winner:1});
  game=transition(game,0,{type:'discard'});
  assert.deepEqual(game.votes,[null,null]);
  assert.deepEqual(game.scores,[0,0]);
  assert.throws(()=>transition(game,0,{type:'discard'}));
  game=transition(game,0,{type:'vote',winner:1});
  game=transition(game,1,{type:'vote',winner:1});
  assert.throws(()=>transition(game,1,{type:'discard'}));
});

test('both players can delegate a round to the same favorite shown in the review',()=>{
  function delegate(mode:'openings'|'chaos',cards:[string,string]) {
    let game=readyGame(mode);
    game={...game,phase:'debate',cards};
    game=transition(game,0,{type:'vote',winner:'both'});
    assert.equal(game.phase,'debate');
    game=transition(game,1,{type:'vote',winner:0});
    assert.equal(game.phase,'debate');
    game=transition(game,1,{type:'vote',winner:'both'});
    assert.equal(game.phase,'reveal');
    return game;
  }
  const left=openingById.get('inferno')!,right=openingById.get('mob-999')!;
  assert.deepEqual(compareOpenings(left,right),{winner:1,reason:'aura'});
  const music=delegate('openings',[left.id,right.id]);
  assert.deepEqual(music.scores,[0,1]);
  assert.equal(music.history[0].decision,'analysis');
  const fullRelease=delegate('openings',['specialz','bbbb']);
  assert.deepEqual(fullRelease.scores,[0,1]);
  assert.match(fullRelease.history[0].decisionNote??'',/YouTube и слушателям на Last\.fm/);
  const specialz=openingById.get('specialz')!,bling=openingById.get('bbbb')!;
  assert.deepEqual(compareOpenings(specialz,bling),{winner:1,reason:'audience'});
  assert.deepEqual(compareOpenings(bling,specialz),{winner:0,reason:'audience'});
  assert.deepEqual(compareOpenings({...specialz,lastFm:undefined},bling),{winner:1,reason:'views'});
  assert.deepEqual(compareOpenings({...specialz,musicRelease:{...specialz.musicRelease,views:null}},bling),{winner:1,reason:'listeners'});
  const battlecry=openingById.get('battlecry')!,again=openingById.get('again')!;
  assert.ok(battlecry.musicRelease.views!>again.musicRelease.views!);
  assert.deepEqual(compareOpenings(battlecry,again),{winner:1,reason:'audience'});
  const duel=delegate('chaos',['boros','saitama']);
  assert.deepEqual(duel.scores,[0,1]);
  assert.equal(duel.history[0].decision,'analysis');
  const tie=delegate('chaos',['saitama','saitama']);
  assert.equal(tie.history[0].decision,'draw');
  assert.equal(tie.scores[0]+tie.scores[1],1);
});
test('every roster matchup has a symmetric, sourced, non-voting verdict',()=>{for(const a of characters)for(const b of characters){const v=communityVerdict(a.id,b.id);const reversed=communityVerdict(b.id,a.id);assert.equal(v.winner,reversed.winner);assert.ok(v.sources.length);assert.ok(v.title);assert.ok(!/\d+%/.test(v.summary));}});

test('all fighters have a concrete feat, a power tier and two explained technique levels',()=>{
  const ids=characters.map(fighter=>fighter.id).sort();
  assert.deepEqual(Object.keys(techniques).sort(),ids);
  assert.deepEqual(Object.keys(powerLevels).sort(),ids);
  assert.deepEqual(Object.keys(powerExamples).sort(),ids);
  assert.deepEqual(powerRanks,['F','D','C','B','A','S','SS','SSS']);
  assert.deepEqual(new Set(characters.map(fighter=>fighter.powerRank)),new Set(powerRanks));
  assert.deepEqual([34,35,48,55,73,90,95,98].map(rankFor),powerRanks);
  assert.ok(characters.every(fighter=>fighter.powerExample.trim().length>0));
  for(const fighter of characters)for(const kind of ['attack','defense'] as const){
    const move=techniques[fighter.id][kind];
    const {level}=powerLevels[fighter.id][kind];
    assert.ok(move.name && move.example && levelLabels[level],fighter.id);
  }
  assert.equal(powerLevels.saitama.attack.level,'cosmic');
  assert.equal(powerLevels.deku.attack.level,'city');
  assert.equal(powerLevels.gojo.defense.level,'effect');
});

test('AI comparisons accept only the fighters and retrieved discussion sources',()=>{
  const ids:[string,string]=['kaido','luffy'];
  const request=buildRequest(ids);
  assert.ok(request.input.includes('Гир 5'));
  assert.deepEqual(request.text.format.schema.properties.winner,{type:'string',enum:ids});
  const forum='https://www.reddit.com/r/OnePiece/comments/example/duel';
  const fake='https://www.reddit.com/r/OnePiece/comments/unretrieved/duel';
  const evidence=characters.find(c=>c.id==='luffy')!.sources[0].url;
  const report={winner:'luffy',confidence:'low',summary:'Прогноз',reasons:[{title:'Сила',detail:'Сравнение ударов',urls:[evidence]},{title:'Скорость',detail:'Сравнение реакции',urls:[fake]}],scenario:'Начало боя',counter:'Способ контратаки',community:{status:'mixed',summary:'Мнения участников разделились',urls:[forum,fake]}};
  const envelope=(winner:string,includeForum=true):ModelResponse=>({id:'resp_test',status:'completed',output:[
    {type:'web_search_call',status:'completed',action:{sources:includeForum?[{url:forum,title:'Фанатская ветка'}]:[]}},
    {type:'message',content:[{type:'output_text',text:JSON.stringify({...report,winner})}]},
  ]});
  const parsed=parseAnalysis(envelope('luffy'),ids,0);
  assert.deepEqual(parsed.community?.sources.map(source=>source.url),[forum]);
  assert.deepEqual(parsed.reasons[1].sources,[]);
  assert.equal(parseAnalysis(envelope('luffy',false),ids,0).community,null);
  assert.throws(()=>parseAnalysis(envelope('gojo'),ids,0));
  assert.throws(()=>parseAnalysis({...envelope('luffy'),status:'incomplete'},ids,0));
});

test('every fighter has all seven integer scores on a 100 point scale',()=>{
  assert.deepEqual(Object.keys(ratings).sort(), [...allCards].sort());
  assert.equal(slots.length,7);
  for (const [id,row] of Object.entries(ratings)) {
    assert.equal(row.length,slots.length,id);
    assert.ok(slots.every(slot=>{
      const score=slotScore(id,slot);
      return Number.isInteger(score)&&score>=1&&score<=100;
    }),id);
  }
});

test('draft uses one deck, locks each slot and requires consensus after 14 picks',()=>{
  let game=transition(createGame('Host','draft'),1,{type:'join',name:'Guest'});
  game=transition(game,0,{type:'start'});
  assert.deepEqual(game.builds,[{},{}]);
  for (const slot of slots) for (const actor of [0,1]) {
    assert.throws(()=>transition(game,actor,{type:'draft-advice'}));
    assert.equal(game.turn,actor);
    assert.throws(()=>transition(game,actor,{type:'vote',winner:actor}));
    game=transition(game,actor,{type:'draw'});
    const original=game.cards[actor]!;
    assert.throws(()=>transition(game,actor,{type:'draw'}));
    if (slot==='strength') {
      game=transition(game,actor,{type:'discard',card:original});
      assert.throws(()=>transition(game,actor,{type:'assign',card:original,slot}));
    }
    const card=game.cards[actor]!;
    assert.throws(()=>transition(game,actor,{type:'discard',card}));
    assert.throws(()=>transition(game,1-actor,{type:'assign',slot,card}));
    if (slot!=='strength') assert.throws(()=>transition(game,actor,{type:'assign',slot:'strength',card}));
    game=transition(game,actor,{type:'assign',slot,card});
    assert.equal(game.builds![actor][slot],card);
    assert.deepEqual(game.cards,[null,null]);
  }
  assert.equal(new Set(game.used.flat()).size,16);
  assert.equal(game.phase,'debate');
  assert.throws(()=>transition(game,0,{type:'vote',winner:'both'}));
  game=transition(game,0,{type:'vote',winner:0});
  game=transition(game,1,{type:'vote',winner:1});
  game=transition(game,1,{type:'draft-advice'});
  assert.deepEqual(game.votes,[0,1]);
  assert.deepEqual(game.scores,[0,0]);
  assert.ok(game.draftAdvice);
  assert.equal(transition(game,0,{type:'draft-advice'}).draftAdvice,game.draftAdvice);
  const equal=structuredClone(game);
  equal.builds![1]={...equal.builds![0]};
  delete equal.draftAdvice;
  assert.match(transition(equal,0,{type:'draft-advice'}).draftAdvice!,/равны/);
  assert.equal(game.phase,'debate');
  game=transition(game,0,{type:'vote',winner:1});
  assert.equal(game.phase,'finished');
  assert.deepEqual(game.scores,[0,1]);
  assert.throws(()=>transition(game,0,{type:'vote',winner:0}));
  for(const actor of [0,1]) game=transition(game,actor,{type:'rematch'});
  assert.deepEqual(game.builds,[{},{}]);
  assert.deepEqual(game.scores,[0,0]);
  assert.equal(game.draftAdvice,undefined);
  assert.ok(game.players.every(p=>p&&!p.discarded));
  assert.deepEqual(game.used,[[],[]]);
});
