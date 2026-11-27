export type Playback = {
  card: string;
  position: number;
  startsAt: number | null;
  by: number;
};

export type ListenCommand = 'play' | 'pause' | 'restart' | 'seek';

export function playbackPosition(playback:Playback, serverNow:number) {
  return playback.position + (playback.startsAt===null ? 0 : Math.max(0,(serverNow-playback.startsAt)/1000));
}
