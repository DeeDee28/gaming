import assert from 'node:assert/strict';
import test from 'node:test';
import {createGame, transition} from '../lib/game';
import {checkMusic, chorusSeconds, frameCount, scoreVocalTake, type VocalTake} from '../lib/vocal-score';
import {musicFrame, vocalPitch} from '../lib/vocal-features';
import {captureTake} from '../lib/vocal-capture';
import {chorusStart} from '../data/chorus-starts';
import starts from '../data/chorus-starts.json';
import {openings} from '../data/openings';

const notes = [60,62,64,67,65,69,67,64,60,62,64,65,62,60,59,60];
const pitches = Array.from({length:frameCount}, (_,i) => notes[Math.floor(i/5)]);
const music = pitches.map(p => '0'.repeat(p%12) + 'f' + '0'.repeat(11-p%12)).join('');
const exact: VocalTake = {music,voice:pitches.map(p=>p*4)};
const drone: VocalTake = {music,voice:Array(frameCount).fill(240)};

test('each TV edit has room for a full chorus sample', () => {
  assert.deepEqual(Object.keys(starts).sort(),openings.map(o=>o.id).sort());
  for (const opening of openings) {
    const start = chorusStart(opening);
    assert.equal(start, (starts as Record<string,number>)[opening.id], opening.id);
    assert.ok(start >= 0 && start + chorusSeconds < opening.durationSeconds);
  }
});

test('timing, transposition and pitch changes affect similarity as expected', () => {
  for (const shift of [-12,-3.5,0,5,12]) {
    assert.equal(scoreVocalTake({music,voice:exact.voice.map(p=>p+4*shift)}),100);
  }
  const late = scoreVocalTake({music,voice:[0,0,...exact.voice.slice(0,-2)]});
  const scrambled = scoreVocalTake({music,voice:[...exact.voice].reverse()});
  const monotone = scoreVocalTake(drone);
  assert.ok(late>85 && late>scrambled+12 && monotone<35,JSON.stringify({late,scrambled,monotone}));
  assert.throws(()=>checkMusic('0'.repeat(frameCount*12)));
  assert.throws(()=>checkMusic('f'.repeat(frameCount*12)));
  assert.throws(()=>checkMusic(music.slice(12)));
  assert.throws(()=>scoreVocalTake({music,voice:Array(frameCount).fill(0)}));
  assert.throws(()=>scoreVocalTake({music,voice:exact.voice.map((p,i)=>i<20?p:0)}));
  assert.throws(()=>scoreVocalTake({music,voice:exact.voice.map((p,i)=>i?p:999)}));
});

const hz = (pitch: number) => 440 * 2**((pitch-69)/12);
function waveform(pitch: number, rate: number, harmonic: number) {
  return Float32Array.from({length:4096},(_,i)=>{
    const t=2*Math.PI*hz(pitch)*i/rate;
    return .15*(Math.sin(t)+harmonic*(Math.sin(2*t)+.5*Math.sin(3*t)));
  });
}
function spectrum(data: Float32Array, pitch: number, binHz: number) {
  data.fill(-110);
  const bin=hz(pitch)/binHz;
  for (let i=Math.floor(bin)-1;i<=Math.ceil(bin)+1;i++) data[i]=-23-6*(i-bin)**2;
  data[Math.round(hz(pitch+7)/binHz)]=-37;
}

test('hum and rich harmonic vowels produce the same pitch against a note with backing', () => {
  for (const rate of [44100,48000]) {
    assert.equal(vocalPitch(new Float32Array(4096),rate),0);
    const profile = pitches.map(note => {
      const bins = new Float32Array(2048);
      spectrum(bins,note,rate/4096);
      return musicFrame(bins,rate/4096);
    }).join('');
    for (const harmonic of [0,.85]) {
      const voice=pitches.map(p=>vocalPitch(waveform(p-5,rate,harmonic),rate));
      assert.equal(scoreVocalTake({music:profile,voice}),100);
    }
    assert.equal(musicFrame(Float32Array.from({length:2048},(_,i)=>-42+i%4),rate/4096),'000000000000');
  }
});

test('capture follows the player, stops tab sharing before singing and releases devices on failure or cancel', async () => {
  const original = ['window','navigator','AudioContext','performance'].map(key=>
    [key,Object.getOwnPropertyDescriptor(globalThis,key)] as const);
  function replace(key: string,value: unknown) {
    Object.defineProperty(globalThis,key,{configurable:true,value});
  }
  try {
    for (const scenario of ['speaker','headphones','external','quiet','abort','missing-audio','denied']) {
      let now=0, playing=false, closed=false, position=0, playedAt=0, frame=0, voice=0;
      const mic={stopped:false,stop(){this.stopped=true;}};
      const sound={stopped:false,stop(){this.stopped=true;}};
      const screen={...sound,enabled:true,getSettings:()=>({displaySurface:'browser'})};
      const share=scenario==='headphones' || scenario==='missing-audio';
      const player={
        playVideo(){playing=true;playedAt=now;},pauseVideo(){playing=false;},
        getPlayerState:()=>playing ? 1 : 2,seekTo:(value:number)=>{position=value;},
        getCurrentTime:()=>now-playedAt<100 ? 70 : position+(now-playedAt)/1000,
        destroy(){},mute(){},unMute(){},setVolume(){},
      };
      replace('window',{get AudioContext(){return globalThis.AudioContext;},
        setTimeout(fn:()=>void,delay:number){now+=delay;queueMicrotask(fn);return 0;}});
      replace('performance',{now:()=>now});
      replace('navigator',{mediaDevices:{
        getUserMedia:async()=>{
          if (scenario==='denied') throw new DOMException('Denied','NotAllowedError');
          return {getTracks:()=>[mic]};
        },
        getDisplayMedia:async()=>({getTracks:()=>[screen,sound],getVideoTracks:()=>[screen],
          getAudioTracks:()=>scenario==='missing-audio'?[]:[sound]}),
      }});
      replace('AudioContext',class {
        sampleRate=48000;
        async close(){closed=true;}
        async resume(){}
        createMediaStreamSource(){return {connect(){}};}
        createAnalyser(){return {
          context:this,frequencyBinCount:2048,
          getFloatFrequencyData(data:Float32Array){spectrum(data,pitches[frame++],48000/4096);},
          getFloatTimeDomainData(data:Float32Array){
            assert.equal(playing,false);
            if (share) assert.ok(screen.stopped && sound.stopped);
            if (scenario!=='quiet') data.set(waveform(pitches[voice++]-5,48000,.6));
          },
        };}
      });
      const controller=new AbortController();
      const steps=new Set<string>();
      const result=captureTake(scenario==='external'?null:player,54,share,controller.signal,progress=>{
        steps.add(progress.step);
        if (scenario==='abort' && progress.step==='countdown') controller.abort();
      });
      if (scenario==='speaker' || scenario==='headphones' || scenario==='external') {
        assert.equal(scoreVocalTake(await result),100);
        assert.deepEqual([...steps],['permission',scenario==='external'?'external':'loading','listen','countdown','sing']);
        assert.equal(frame,frameCount);
        assert.equal(voice,frameCount);
        assert.ok(now>=18900 && now<20000);
      } else if (scenario==='abort') await assert.rejects(result,{name:'AbortError'});
      else if (scenario==='denied') await assert.rejects(result,{name:'NotAllowedError'});
      else if (scenario==='missing-audio') await assert.rejects(result,/аудио вкладки/);
      else await assert.rejects(result,/мало голоса/);
      assert.equal(closed,true);
      if (share) assert.ok(screen.stopped && sound.stopped);
      if (!['denied','missing-audio'].includes(scenario)) assert.ok(mic.stopped);
    }
  } finally {
    for (const [key,descriptor] of original) {
      if (descriptor) Object.defineProperty(globalThis,key,descriptor);
      else Reflect.deleteProperty(globalThis,key);
    }
  }
});

function deal(mode: 'chaos'|'openings' = 'openings') {
  let game=createGame('A',mode);
  game=transition(game,1,{type:'join',name:'B'});
  game=transition(game,0,{type:'start'});
  game=transition(game,0,{type:'draw'});
  return transition(game,1,{type:'draw'});
}

test('only the other player can accept, and declining or changing a clip clears the invitation', () => {
  assert.throws(()=>transition(deal('chaos'),0,{type:'challenge'}));
  let g=transition(deal(),0,{type:'vote',winner:0});
  g=transition(g,1,{type:'vote',winner:1});
  g=transition(g,1,{type:'challenge'});
  const duelId=g.duel!.id;
  assert.throws(()=>transition(g,1,{type:'accept-duel',duelId}));
  assert.throws(()=>transition(g,0,{type:'challenge'}));
  assert.throws(()=>transition(g,1,{type:'sing',duelId,card:g.cards[1]!,take:exact}));
  assert.equal(transition(g,0,{type:'discard'}).duel,undefined);
  assert.equal(transition(g,0,{type:'vote',winner:1}).duel,undefined);
  const declined=transition(g,0,{type:'cancel-duel',duelId});
  assert.equal(declined.duel,undefined);
  assert.deepEqual(declined.votes,[0,1]);
  g=transition(g,0,{type:'accept-duel',duelId});
  assert.deepEqual(g.votes,[null,null]);
  assert.throws(()=>transition(g,0,{type:'discard'}));
  assert.throws(()=>transition(g,0,{type:'vote',winner:'both'}));
  assert.throws(()=>transition(g,0,{type:'listen',command:'play',card:g.cards[0]!}));
  assert.throws(()=>transition(g,0,{type:'sing',duelId,card:g.cards[1]!,take:exact}));
  g=transition(g,0,{type:'sing',duelId,card:g.cards[0]!,take:exact});
  assert.deepEqual(g.duel!.submitted,[true,false]);
  assert.throws(()=>transition(g,0,{type:'sing',duelId,card:g.cards[0]!,take:exact}));
  const cancelled=transition(g,1,{type:'cancel-duel',duelId});
  assert.equal(cancelled.duelScores,undefined);
  assert.deepEqual(cancelled.scores,[0,0]);
  assert.equal(transition(cancelled,0,{type:'vote',winner:'both'}).votes[0],'both');
});

test('equal performances invite a new take, then the better singer gets exactly one point', () => {
  let g=transition(deal(),0,{type:'challenge'});
  const duelId=g.duel!.id;
  g=transition(g,1,{type:'accept-duel',duelId});
  for (const actor of [1,0]) g=transition(g,actor,{type:'sing',duelId,card:g.cards[actor]!,take:exact});
  assert.equal(g.history.length,0);
  assert.deepEqual(g.scores,[0,0]);
  assert.equal(g.duel!.tie,100);
  assert.deepEqual(g.duel!.submitted,[false,false]);
  assert.throws(()=>transition(g,1,{type:'sing',duelId,card:g.cards[1]!,take:exact}));
  const repeat = g.duel!.id;
  g=transition(g,1,{type:'sing',duelId:repeat,card:g.cards[1]!,take:exact});
  const second={type:'sing',duelId:repeat,card:g.cards[0]!,take:drone} as const;
  g=transition(g,0,second);
  assert.throws(()=>transition(g,0,second));
  assert.deepEqual(g.scores,[0,1]);
  assert.equal(g.phase,'reveal');
  assert.equal(g.history[0].decision,'vocals');
  assert.deepEqual(g.history[0].similarity,[scoreVocalTake(drone),100]);
  assert.equal(g.duelScores,undefined);
  assert.equal(g.duel,undefined);
  for (const seat of [0,1]) g=transition(g,seat,{type:'ready'});
  assert.equal(g.round,2);
  assert.equal(g.history.length,1);
});
