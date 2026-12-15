import { useEffect, useRef } from 'react';

let apiPromise: Promise<any> | null = null;

function loadYouTubeApi(): Promise<any> {
  const w = window as any;
  if (w.YT && w.YT.Player) return Promise.resolve(w.YT);
  if (!apiPromise) {
    apiPromise = new Promise((resolve) => {
      const prev = w.onYouTubeIframeAPIReady;
      w.onYouTubeIframeAPIReady = () => {
        if (typeof prev === 'function') prev();
        resolve(w.YT);
      };
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      document.head.appendChild(tag);
    });
  }
  return apiPromise;
}

interface Props {
  videoId: string;
  playing: boolean;
  tempo?: number;
  getPosition: () => number;
}

export function DeckVideo({ videoId, playing, tempo = 1, getPosition }: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<any>(null);
  const readyRef = useRef(false);
  const playingRef = useRef(playing);
  const tempoRef = useRef(tempo);
  playingRef.current = playing;
  tempoRef.current = tempo;

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;

    loadYouTubeApi().then((YT) => {
      if (cancelled || !hostRef.current) return;
      const inner = document.createElement('div');
      inner.style.width = '100%';
      inner.style.height = '100%';
      hostRef.current.innerHTML = '';
      hostRef.current.appendChild(inner);

      const player = new YT.Player(inner, {
        videoId,
        width: '100%',
        height: '100%',
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          modestbranding: 1,
          rel: 0,
          fs: 0,
          playsinline: 1,
          iv_load_policy: 3,
        },
        events: {
          onReady: () => {
            if (cancelled) return;
            readyRef.current = true;
            playerRef.current = player;
            try {
              player.mute();
              if (typeof player.setPlaybackRate === 'function') {
                player.setPlaybackRate(Math.max(0.5, Math.min(2, tempoRef.current)));
              }
              if (playingRef.current) player.playVideo();
              else player.pauseVideo();
              const pos = getPosition();
              if (pos > 0.2) player.seekTo(pos, true);
            } catch {}
            timer = window.setInterval(() => {
              const p = playerRef.current;
              if (!p || typeof p.getCurrentTime !== 'function') return;
              try {
                const target = getPosition();
                const cur = p.getCurrentTime();
                if (Math.abs(cur - target) > 0.75) p.seekTo(target, true);
                const st = p.getPlayerState?.();
                if (playingRef.current && st !== 1 && st !== 3) p.playVideo();
                else if (!playingRef.current && st === 1) p.pauseVideo();
              } catch {}
            }, 250);
          },
        },
      });
      playerRef.current = player;
    });

    return () => {
      cancelled = true;
      readyRef.current = false;
      if (timer) window.clearInterval(timer);
      const p = playerRef.current;
      playerRef.current = null;
      if (p && typeof p.destroy === 'function') {
        try { p.destroy(); } catch {}
      }
      if (hostRef.current) hostRef.current.innerHTML = '';
    };
  }, [videoId]);

  useEffect(() => {
    if (!readyRef.current) return;
    const p = playerRef.current;
    if (!p) return;
    try {
      if (typeof p.setPlaybackRate === 'function') {
        p.setPlaybackRate(Math.max(0.5, Math.min(2, tempo)));
      }
      if (playing) p.playVideo();
      else p.pauseVideo();
    } catch {}
  }, [playing, tempo]);

  return (
    <div className="deck-video-host">
      <div ref={hostRef} className="deck-video-inner" />
    </div>
  );
}
