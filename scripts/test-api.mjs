import assert from 'node:assert/strict';
const origin=process.argv[2]||'http://127.0.0.1:5173';
async function request(path,body,token){const response=await fetch(origin+path,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json',Origin:origin}:{}),...(token?{Authorization:`Bearer ${token}`}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(10000)});return {status:response.status,data:await response.json()};}
for(const mode of ['chaos','universe','openings']){
  const host=await request('/api/rooms',{name:'QA Хост',mode});assert.equal(host.status,201);const code=host.data.code;const path='/api/rooms/'+code;
  const join=await request(path,{type:'join',name:'QA Гость'});assert.equal(join.status,200);
  const tokens=[host.data.token,join.data.token];assert.equal((await request(path)).status,401);assert.equal((await request(path,undefined,'wrong')).status,403);
  assert.equal((await request(path,{type:'join',name:'Третий'})).status,400);
  let state=join.data;
  async function act(player,action,expect=200){const r=await request(path,{...action,version:state.version},tokens[player]);assert.equal(r.status,expect,JSON.stringify(r.data));if(r.status===200)state=r.data;return r;}
  await act(1,{type:'start'},400);await act(0,{type:'start'});
  await act(0,{type:'change-mode',mode:'openings'},400);
  if(mode==='universe'){assert.equal(state.game.options[0].length,5);await act(0,{type:'choose',universe:state.game.options[0][0]});await act(1,{type:'choose',universe:state.game.options[1][0]});}
  for(let round=1;round<=5;round++){
    const first=(round-1)%2;await act(1-first,{type:'draw'},400);await act(first,{type:'draw'});await act(1-first,{type:'draw'});assert.equal(state.verdict,null);
    assert.equal((await request(path+'/analysis',{round},tokens[0])).status,409);
    if(round===1){
      if(mode==='openings'){
        const [left,right]=state.game.cards;
        await act(0,{type:'listen',card:'arbitrary-video',command:'play'},400);
        await act(0,{type:'listen',card:left,command:'play'});
        assert.equal(state.game.playback.card,left);
        assert.ok(state.game.playback.startsAt>=state.serverNow);
        assert.deepEqual((await request(path,undefined,tokens[1])).data.game.playback,state.game.playback);
        await act(1,{type:'listen',card:left,command:'pause'});
        assert.equal(state.game.playback.startsAt,null);
        await act(0,{type:'listen',card:left,command:'seek',position:33});
        assert.equal(state.game.playback.position,33);
        assert.equal(state.game.playback.startsAt,null);
        assert.deepEqual((await request(path,undefined,tokens[1])).data.game.playback,state.game.playback);
        await act(1,{type:'listen',card:right,command:'play'});
        assert.equal(state.game.playback.card,right);
      }
      await act(1,{type:'vote',winner:'both'});
      await act(0,{type:'discard'});
      assert.deepEqual(state.game.votes,[null,null]);
      await act(0,{type:'discard'},400);await act(1,{type:'discard'});
      if(mode==='openings')assert.equal(state.game.playback,null);
    }
    if(mode==='openings' && round===2){
      await act(1,{type:'challenge'});
      const duelId=state.game.duel.id;
      await act(0,{type:'accept-duel',duelId});
      const notes=Array.from({length:80},(_,i)=>60+Math.floor(i/5)%7);
      const music=notes.map(n=>'0'.repeat(n%12)+'f'+'0'.repeat(11-n%12)).join('');
      const take={music,voice:notes.map(n=>4*n)};
      const submit={type:'sing',duelId,card:state.game.cards[0],take};
      await act(0,submit);
      assert.equal(state.game.phase,'debate');
      const other=(await request(path,undefined,tokens[1])).data.game;
      for(const game of [state.game,other]){
        assert.deepEqual(game.duel.submitted,[true,false]);
        assert.ok(!('duelScores' in game));
        assert.ok(!JSON.stringify(game).includes(music));
        assert.equal(game.history.length,1);
      }
      await act(0,submit,400);
      await act(1,{...submit,card:state.game.cards[1],take:{music,voice:notes.map(()=>240)}});
      const result=state.game.history.at(-1);
      assert.equal(result.decision,'vocals');
      assert.equal(result.similarity[0],100);
      assert.ok(result.similarity[1]<35);
      assert.equal(result.winner,0);
      assert.equal(state.game.duel,undefined);
    }else{
      const agreed=round%2;await act(0,{type:'vote',winner:agreed});assert.equal(state.game.phase,'debate');assert.equal(state.verdict,null);
      await act(1,{type:'vote',winner:agreed});
    }
    assert.equal(state.game.phase,'reveal');if(mode==='openings')assert.equal(state.verdict,null);else assert.ok(state.verdict.title);assert.equal(state.game.scores.reduce((a,b)=>a+b),round);
    if(!state.analysisEnabled){
      const analysis=await request(path+'/analysis',{round},tokens[1]);
      assert.equal(analysis.status,200);
      assert.equal(analysis.data.status,state.game.cards[0]===state.game.cards[1]?'mirror':'disabled');
    }
    const reconnected=await request(path,undefined,tokens[1]);assert.deepEqual(reconnected.data.game,state.game);assert.equal(reconnected.data.actor,1);assert.ok(!('used' in state.game));assert.ok(!('openingRotation' in state.game));assert.ok(!('host_token' in state));
    // Both participants submit the same known version: one must retry, never double count.
    const version=state.version;
    const simultaneous=await Promise.all(tokens.map(secret=>request(path,{type:'ready',version},secret)));
    assert.equal(simultaneous.filter(r=>r.status===200).length,1);assert.equal(simultaneous.filter(r=>r.status===409).length,1);
    state=simultaneous.find(r=>r.status===200).data;const retry=simultaneous.findIndex(r=>r.status===409);await act(retry,{type:'ready'});
  }
  assert.equal(state.game.phase,'finished');assert.equal(state.game.history.length,5);assert.equal(state.historyVerdicts.length,mode==='openings'?0:5);assert.deepEqual(state.game.scores,[2,3]);
  await act(0,{type:'change-mode',mode:'unknown'},400);
  const nextMode=mode==='chaos'?'openings':'universe';
  await act(0,{type:'rematch'});
  await act(1,{type:'change-mode',mode:nextMode});
  if(mode!==nextMode){
    assert.equal(state.game.phase,'finished');
    assert.deepEqual(state.game.nextMode,[mode,nextMode]);
    assert.deepEqual((await request(path,undefined,tokens[0])).data.game.nextMode,[mode,nextMode]);
    await act(0,{type:'change-mode',mode:nextMode});
  }
  assert.equal(state.code,code);
  assert.equal(state.game.mode,nextMode);
  assert.equal(state.game.phase,nextMode==='universe'?'choose':'draw');
  assert.equal(state.game.round,1);
  assert.equal(state.game.nextMode,undefined);
  assert.equal(state.game.playback,undefined);
  assert.deepEqual(state.game.ready,[false,false]);
  assert.deepEqual(state.game.scores,[0,0]);
  assert.equal(state.game.history.length,0);
  assert.deepEqual(state.game.players.map(p=>[p.name,p.discarded,p.universe]),[['QA Хост',false,null],['QA Гость',false,null]]);
  console.log(`PASS ${mode}: full match, persistence, rematch and agreement to play ${nextMode} in the same room`);
}
const cross=await fetch(origin+'/api/rooms',{method:'POST',headers:{Origin:'https://another.example','Content-Type':'application/json'},body:JSON.stringify({name:'Test',mode:'chaos'})});assert.ok([400,403].includes(cross.status));console.log('PASS cross-origin mutation rejected');

{
  const host = await request('/api/rooms',{name:'Host',mode:'draft'});
  assert.equal(host.status,201);
  const path='/api/rooms/'+host.data.code;
  const guest=await request(path,{type:'join',name:'Guest'});
  const tokens=[host.data.token,guest.data.token];
  let room=guest.data;
  async function act(seat,action,status=200){
    const result=await request(path,{...action,version:room.version},tokens[seat]);
    assert.equal(result.status,status,result.data.error);
    if(status===200)room=result.data;
  }
  await act(0,{type:'start'});
  assert.equal(room.analysisEnabled,false);
  for(const slot of ['strength','combat','intellect','body','abilities','sensei','speed']){
    for(const seat of [0,1]){
      await act(1-seat,{type:'draw'},400);
      await act(seat,{type:'draw'});
      const first=room.game.cards[seat];
      if(slot==='strength'){
        await act(seat,{type:'discard',card:first});
        await act(seat,{type:'assign',card:first,slot},400);
      }
      const card=room.game.cards[seat];
      await act(seat,{type:'discard',card},400);
      await act(seat,{type:'assign',slot:'unknown',card},400);
      if(slot!=='strength')await act(seat,{type:'assign',slot:'strength',card},400);
      await act(seat,{type:'assign',slot,card});
      const reloaded=await request(path,undefined,tokens[1-seat]);
      assert.equal(reloaded.data.game.builds[seat][slot],card);
    }
  }
  await act(0,{type:'vote',winner:'both'},400);
  for(const seat of [0,1])await act(seat,{type:'vote',winner:0});
  assert.equal(room.game.phase,'finished');
  assert.deepEqual(room.game.scores,[1,0]);
  for(const seat of [0,1])await act(seat,{type:'change-mode',mode:'chaos'});
  assert.equal(room.game.mode,'chaos');
  assert.equal(room.game.builds,undefined);
  console.log('PASS draft: rerolls, assignments, persistence, voting and mode change');
}
