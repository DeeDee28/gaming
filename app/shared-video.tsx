'use client';

import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Volume2, VolumeX } from 'lucide-react';
import { watchUrl, type Opening } from '../data/openings';
import { playbackPosition, type Playback } from '../lib/opening-playback';

type YouTubePlayer = {
  playVideo():void;
  pauseVideo():void;
  seekTo(seconds:number,allowSeekAhead:boolean):void;
  getCurrentTime():number;
  getPlayerState():number;
  mute():void;
  unMute():void;
  isMuted():boolean;
  destroy():void;
};
type YouTubeApi = {
  Player: new(element:HTMLIFrameElement,options:{events:{
    onReady(event:{target:YouTubePlayer}):void;
    onError():void;
    onAutoplayBlocked():void;
  }})=>YouTubePlayer;
};
type VideoWindow = Window & { YT?:YouTubeApi; onYouTubeIframeAPIReady?:()=>void };

let apiRequest:Promise<YouTubeApi>|null=null;
function loadYouTube() {
  const browser=window as VideoWindow;
  if(browser.YT?.Player) return Promise.resolve(browser.YT);
  if(apiRequest) return apiRequest;
  apiRequest=new Promise<YouTubeApi>((resolve,reject)=>{
    const tag=document.createElement('script');
    const previous=browser.onYouTubeIframeAPIReady;
    const finish=(error?:Error)=>{
      clearTimeout(timeout);
      browser.onYouTubeIframeAPIReady=previous;
      if(!error&&browser.YT?.Player) resolve(browser.YT);
      else {tag.remove();reject(error??new Error('YouTube player unavailable'));}
    };
    const timeout=setTimeout(()=>finish(new Error('YouTube timed out')),10000);
    browser.onYouTubeIframeAPIReady=()=>{finish();previous?.();};
    tag.src='https://www.youtube.com/iframe_api';
    tag.async=true;
    tag.onerror=()=>finish(new Error('YouTube unavailable'));
    document.head.appendChild(tag);
  }).catch(error=>{apiRequest=null;throw error;});
  return apiRequest;
}

function snapshot(playback:Playback,clockOffset:number,duration:number) {
  const now=Date.now()+clockOffset;
  const position=Math.min(duration,playbackPosition(playback,now));
  const running=playback.startsAt!==null&&now>=playback.startsAt&&position<duration;
  return {position,running};
}

export function SharedVideo({opening,playback,clockOffset}:{opening:Opening;playback:Playback;clockOffset:number}) {
  const host=useRef<HTMLDivElement>(null);
  const player=useRef<YouTubePlayer|null>(null);
  const playerReady=useRef(false);
  const lastCommand=useRef('');
  const current=useRef({playback,clockOffset});
  const soundPreference=useRef(false);
  const [status,setStatus]=useState<'loading'|'ready'|'blocked'|'error'>('loading');
  const [sound,setSound]=useState(false);
  const [retry,setRetry]=useState(0);
  const {videoId,title,durationSeconds}=opening;

  function synchronize(force=false) {
    const video=player.current;
    if(!video||!playerReady.current) return;
    const {playback,clockOffset}=current.current;
    const {position,running}=snapshot(playback,clockOffset,durationSeconds);
    const command=`${playback.startsAt}:${playback.position}:${running}`;
    if(force||command!==lastCommand.current) {
      lastCommand.current=command;
      if(running) {
        if(Math.abs(video.getCurrentTime()-position)>0.8) video.seekTo(position,true);
        video.playVideo();
      } else {
        video.pauseVideo();
        if(position<durationSeconds&&Math.abs(video.getCurrentTime()-position)>0.8) video.seekTo(position,true);
      }
    } else if(running&&video.getPlayerState()===1&&Math.abs(video.getCurrentTime()-position)>2.5) {
      video.seekTo(position,true);
    }
  }

  useEffect(()=>{current.current={playback,clockOffset};},[playback,clockOffset]);

  useEffect(()=>{
    const mount=host.current;
    if(!mount) return;
    let disposed=false;
    let instance:YouTubePlayer|undefined;
    let readyTimeout:ReturnType<typeof setTimeout>;
    let syncTimer:ReturnType<typeof setInterval>;
    loadYouTube().then(api=>{
      if(disposed) return;
      const frame=document.createElement('iframe');
      const {position}=snapshot(current.current.playback,current.current.clockOffset,durationSeconds);
      const params=new URLSearchParams({enablejsapi:'1',origin:location.origin,playsinline:'1',controls:'0',rel:'0',start:String(Math.floor(position<durationSeconds?position:0))});
      frame.title=title;
      frame.referrerPolicy='strict-origin-when-cross-origin';
      frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';
      frame.allowFullscreen=true;
      frame.src=`https://www.youtube-nocookie.com/embed/${videoId}?${params}`;
      mount.replaceChildren(frame);
      readyTimeout=setTimeout(()=>{if(!disposed&&!playerReady.current) setStatus('error');},12000);
      instance=new api.Player(frame,{events:{
        onReady:({target})=>{
          if(disposed) return;
          clearTimeout(readyTimeout);
          player.current=target;
          playerReady.current=true;
          if(soundPreference.current) target.unMute(); else target.mute();
          setStatus('ready');
          synchronize(true);
          syncTimer=setInterval(()=>synchronize(),450);
        },
        onError:()=>{if(!disposed){playerReady.current=false;clearTimeout(readyTimeout);setStatus('error');}},
        onAutoplayBlocked:()=>{if(!disposed) setStatus('blocked');},
      }});
    }).catch(()=>{if(!disposed)setStatus('error');});
    return ()=>{
      disposed=true;
      clearInterval(syncTimer);
      clearTimeout(readyTimeout);
      player.current=null;
      playerReady.current=false;
      lastCommand.current='';
      instance?.destroy();
      mount.replaceChildren();
    };
  },[videoId,title,durationSeconds,retry]);

  function toggleSound() {
    const video=player.current;
    if(!video) return;
    const turnOn=status==='blocked'||video.isMuted();
    soundPreference.current=turnOn;
    if(turnOn) video.unMute(); else video.mute();
    setSound(turnOn);
    if(status==='blocked') {setStatus('ready');synchronize(true);}
  }
  return <div className="shared-video">
    <div className="shared-video-frame" ref={host}/>
    <div className="shared-video-note">
      {status==='loading'&&<span role="status">Загружается плеер…</span>}
      {status==='error'&&<><span role="status">Видео не открылось в плеере.</span><button className="text-button" onClick={()=>{setStatus('loading');setRetry(k=>k+1);}}>Повторить</button></>}
      {(status==='ready'||status==='blocked')&&<button className="text-button" onClick={toggleSound}>
        {sound&&status!=='blocked'?<VolumeX size={16}/>:<Volume2 size={16}/>} {status==='blocked'?'Смотреть со звуком':sound?'Выключить звук':'Включить звук'}
      </button>}
      <a className="text-button" href={watchUrl(videoId)} target="_blank" rel="noreferrer"><ExternalLink size={15}/> YouTube</a>
    </div>
  </div>;
}
