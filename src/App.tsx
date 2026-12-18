import React, { useState, useEffect, useRef, useMemo } from "react";

type Track = {
  id: string; ytId?: string; title: string; artist: string;
  duration: string; bpm: number; tags: string[]; grad: [string, string];
};
type DeckState = {
  track: Track | null; isPlaying: boolean; currentTime: number; duration: number;
  bpm: number; speed: number; loop: number; echo: number; reverb: number; flanger: number;
  low: number; mid: number; filter: number; gain: number;
};
type YTPlayer = {
  playVideo?: () => void; pauseVideo?: () => void;
  seekTo?: (s: number, allow: boolean) => void;
  loadVideoById?: (id: string) => void;
  getCurrentTime?: () => number; getDuration?: () => number;
  setVolume?: (v: number) => void;
};
declare global { interface Window { YT?: any; onYouTubeIframeAPIReady?: () => void; } }

const CSS = `
.vd-root { position: fixed; inset: 0; width: 100vw; height: 100vh; background: #0b0d12; color: #eef1f7; font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif; display: flex; flex-direction: column; overflow: hidden; user-select: none; text-align: left; }
.vd-root * { box-sizing: border-box; }
.vd-header { height: 44px; background: #11141c; border-bottom: 1px solid #1e2330; display: flex; align-items: center; justify-content: space-between; padding: 0 14px; flex-shrink: 0; }
.vd-logo { font-weight: 900; font-size: 18px; }
.vd-logo span:first-child { color: #fff; } .vd-logo span:last-child { color: #ff6b00; }
.vd-hl, .vd-hr { display: flex; align-items: center; gap: 10px; font-size: 12px; }
.vd-tag { font-size: 11px; color: #8b94a8; }
.vd-rec { background: #1b1f2b; color: #ff3b5c; border: 1px solid #2c3242; border-radius: 6px; padding: 4px 10px; font-size: 11px; font-weight: 700; cursor: pointer; }
.vd-ib { background: transparent; border: none; color: #9aa3b5; font-size: 15px; width: 28px; height: 28px; border-radius: 6px; cursor: pointer; }
.vd-ib:hover { background: #1c2130; color: #fff; }
.vd-user { color: #ff8a00; font-weight: 700; }
.vd-pro { background: linear-gradient(90deg, #ff6b00, #ff2b55); color: #fff; border: none; border-radius: 5px; padding: 4px 10px; font-size: 11px; font-weight: 800; cursor: pointer; }
.vd-wave { height: 58px; background: #07090d; border-bottom: 1px solid #1c212c; flex-shrink: 0; }
.vd-wave canvas { width: 100%; height: 100%; display: block; }

.vd-mid { flex: 1.15 1 0; min-height: 0; display: grid; grid-template-columns: minmax(0,1fr) 136px minmax(0,1fr); gap: 10px; padding: 8px 12px; overflow: hidden; }
.vd-deck { display: flex; flex-direction: column; gap: 5px; min-width: 0; min-height: 0; overflow: hidden; }
.vd-stage { position: relative; flex: 1 1 0; min-height: 0; background: #06080c; border-radius: 10px; overflow: hidden; border: 1px solid #222836; z-index: 1; }
.vd-yt { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 1; background: transparent; }
.vd-yt iframe { width: 100% !important; height: 100% !important; border: none; pointer-events: none; }

.vd-idle { position: absolute; inset: 0; z-index: 2; display: flex; align-items: center; justify-content: center; gap: 28px; background: radial-gradient(circle at 35% 50%, #182033 0%, #090b10 70%); }
.vd-vinyl { width: 112px; height: 112px; border-radius: 50%; background: repeating-radial-gradient(circle, #1e2330 0 2px, #10131a 3px 5px); border: 3px solid #2b3244; box-shadow: 0 0 24px rgba(0,0,0,.8); position: relative; animation: vdspin 4.5s linear infinite; flex-shrink: 0; }
.vd-vinyl::after { content: ""; position: absolute; inset: 34%; border-radius: 50%; background: linear-gradient(135deg, #ff6b00, #ff2b55); }
@keyframes vdspin { to { transform: rotate(360deg); } }
.vd-flanger { background: #121620; border: 1px solid #293144; border-radius: 12px; padding: 12px 14px; display: flex; flex-direction: column; align-items: center; gap: 6px; }
.vd-flanger .lbl { font-size: 10px; font-weight: 800; color: #9aa3b5; }
.vd-flanger input { width: 90px; accent-color: #ff6b00; }

.vd-ovt { position: absolute; top: 8px; left: 8px; right: 8px; z-index: 6; display: flex; justify-content: space-between; gap: 8px; pointer-events: none; }
.vd-meta { background: rgba(6,8,12,.78); padding: 5px 9px; border-radius: 7px; pointer-events: auto; max-width: 75%; }
.vd-title { font-size: 12.5px; font-weight: 700; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.vd-sub { font-size: 10.5px; color: #ff9d3b; font-weight: 600; }
.vd-icons { display: flex; gap: 5px; pointer-events: auto; }
.vd-ovb { background: rgba(6,8,12,.78); color: #d5dbe8; border: 1px solid #2c3446; border-radius: 6px; width: 26px; height: 26px; font-size: 12px; cursor: pointer; }
.vd-play { position: absolute; inset: 0; margin: auto; width: 54px; height: 54px; border-radius: 50%; background: rgba(11,13,18,.8); border: 2px solid #fff; color: #fff; font-size: 20px; cursor: pointer; z-index: 7; }
.vd-play:hover { background: #ff6b00; border-color: #ff6b00; color: #0b0d12; }
.vd-ovbot { position: absolute; left: 8px; right: 8px; bottom: 8px; z-index: 6; background: rgba(6,8,12,.82); padding: 6px 9px; border-radius: 8px; display: flex; align-items: center; gap: 8px; }
.vd-time { font-size: 10.5px; font-variant-numeric: tabular-nums; color: #d5dbe8; white-space: nowrap; }
.vd-prog { flex: 1; height: 5px; background: #2a3142; border-radius: 3px; overflow: hidden; cursor: pointer; }
.vd-prog > div { height: 100%; background: #ff2b55; }
.vd-bpm { font-size: 10px; font-weight: 800; color: #ff9d3b; white-space: nowrap; }

.vd-strip { height: 34px; flex-shrink: 0; display: flex; gap: 5px; align-items: center; background: #121620; border: 1px solid #222836; border-radius: 7px; padding: 0 6px; overflow-x: auto; overflow-y: hidden; white-space: nowrap; cursor: grab; touch-action: pan-x; scrollbar-width: thin; }
.vd-strip::-webkit-scrollbar { height: 4px; } .vd-strip::-webkit-scrollbar-thumb { background: #2d364a; border-radius: 2px; }
.vd-pad { flex: 0 0 auto; background: #1b2130; color: #c7d0e0; border: 1px solid #2c3446; border-radius: 4px; padding: 3px 8px; font-size: 10px; font-weight: 700; cursor: pointer; line-height: 1.2; }
.vd-pad:hover { border-color: #ff6b00; color: #fff; }
.vd-pad.on { background: #ff6b00; color: #0b0d12; border-color: #ff8a00; }
.vd-sep { width: 1px; height: 16px; background: #2a3244; flex: 0 0 auto; }

.vd-mix { background: #121620; border: 1px solid #222836; border-radius: 10px; padding: 8px 6px; display: flex; flex-direction: column; align-items: center; justify-content: space-between; min-height: 0; overflow: hidden; }
.vd-mix h4 { font-size: 11px; font-weight: 800; color: #ff8a00; letter-spacing: .4px; }
.vd-faders { display: flex; gap: 10px; flex: 1; align-items: center; justify-content: center; min-height: 0; padding: 4px 0; }
.vd-fad { display: flex; flex-direction: column; align-items: center; gap: 6px; height: 100%; justify-content: center; }
.vd-fad-box { height: 104px; width: 24px; display: flex; align-items: center; justify-content: center; overflow: visible; }
.vd-fad-box input { width: 100px; transform: rotate(-90deg); accent-color: #ff6b00; cursor: ns-resize; margin: 0; }
.vd-fad span { font-size: 9px; color: #9aa3b5; font-weight: 700; }
.vd-auto { width: 100%; background: #1b2130; color: #9aa3b5; border: 1px solid #2c3345; border-radius: 4px; font-size: 9px; font-weight: 800; padding: 3px 0; cursor: pointer; margin-bottom: 4px; }
.vd-auto.on { background: rgba(255,107,0,.2); color: #ff8a00; border-color: #ff6b00; }
.vd-cross { width: 100%; }
.vd-cross input { width: 100%; accent-color: #ff6b00; margin: 0; }

.vd-lib { flex: 1 1 0; min-height: 0; display: grid; grid-template-columns: 44px 170px minmax(0,1fr); background: #0b0d12; border-top: 1px solid #1e2330; overflow: hidden; }
.vd-rail { background: #10131b; border-right: 1px solid #1e2330; display: flex; flex-direction: column; align-items: center; padding: 8px 0; gap: 8px; }
.vd-rbtn { width: 32px; height: 32px; border-radius: 7px; background: transparent; border: none; color: #8b94a8; font-size: 14px; cursor: pointer; }
.vd-rbtn.on { background: #ff6b00; color: #fff; }
.vd-hist { background: #0e1117; border-right: 1px solid #1e2330; padding: 10px 8px; overflow-y: auto; }
.vd-hist h5 { font-size: 11px; color: #8b94a8; margin-bottom: 8px; font-weight: 600; }
.vd-hitem { width: 100%; text-align: left; background: transparent; border: none; color: #d2d8e6; font-size: 11.5px; padding: 5px 6px; border-radius: 5px; cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.vd-hitem:hover, .vd-hitem.on { background: #1c2230; color: #ff8a00; }

.vd-brow { display: flex; flex-direction: column; min-width: 0; min-height: 0; overflow: hidden; }
.vd-btop { height: 40px; flex-shrink: 0; background: #10131b; border-bottom: 1px solid #1e2330; display: flex; align-items: center; justify-content: space-between; padding: 0 12px; gap: 10px; }
.vd-sbox { display: flex; align-items: center; gap: 6px; background: #171c28; border: 1px solid #283042; border-radius: 6px; padding: 4px 10px; width: 320px; max-width: 50%; }
.vd-sbox input { background: transparent; border: none; outline: none; color: #fff; font-size: 12px; width: 100%; }
.vd-bacts { display: flex; gap: 6px; align-items: center; }
.vd-tool { background: #171c28; border: 1px solid #283042; color: #b7c0d2; border-radius: 5px; padding: 4px 8px; font-size: 11px; cursor: pointer; }
.vd-autopl { background: #ff6b00; color: #fff; border: none; border-radius: 5px; padding: 5px 11px; font-size: 11px; font-weight: 700; cursor: pointer; }

.vd-grid { flex: 1; min-height: 0; overflow-y: auto; padding: 10px 12px; display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 12px; align-content: start; }
.vd-card { cursor: pointer; display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.vd-thumb { position: relative; width: 100%; aspect-ratio: 16/9; border-radius: 6px; overflow: hidden; background: #141823; }
.vd-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
.vd-dur { position: absolute; right: 5px; bottom: 5px; background: rgba(0,0,0,.82); color: #fff; font-size: 10px; font-weight: 700; padding: 1px 5px; border-radius: 3px; }
.vd-hov { position: absolute; inset: 0; background: rgba(5,7,11,.68); display: flex; align-items: center; justify-content: center; gap: 5px; opacity: 0; transition: opacity .14s; }
.vd-card:hover .vd-hov { opacity: 1; }
.vd-hov button { border: none; border-radius: 4px; padding: 4px 7px; font-size: 10px; font-weight: 800; cursor: pointer; }
.vd-ha { background: #00c2ff; color: #051018; } .vd-hb { background: #ff8a00; color: #180d00; } .vd-hq { background: #2a3142; color: #fff; }
.vd-cinfo { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.vd-art { font-size: 11px; font-weight: 700; color: #ff8a00; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.vd-crow { display: flex; justify-content: space-between; gap: 4px; align-items: center; min-width: 0; }
.vd-ctit { font-size: 11px; color: #eef1f7; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.vd-fav { background: transparent; border: none; color: #555e72; cursor: pointer; font-size: 12px; }
.vd-fav.on { color: #ff2b55; }
.vd-toast { position: fixed; bottom: 18px; right: 18px; background: #1c2333; color: #fff; border: 1px solid #ff6b00; padding: 8px 14px; border-radius: 8px; font-size: 12px; z-index: 999; }
`;

const CATALOG: Track[] = [
  { id: "kaumbete", ytId: "3JZ_D3ELwOQ", title: "BIEN - Kaumbete ft. Coster Ojwang (Official Lyric Video)", artist: "Bien", duration: "2:29", bpm: 102, tags: ["bien","kaumbete"], grad: ["#ff512f","#dd2476"] },
  { id: "kaumbete-lyr", ytId: "kJQP7kiw5Fk", title: "Bien ft. Coster Ojwang - KAUMBETE (Lyrics)", artist: "LyricLike", duration: "2:28", bpm: 101, tags: ["bien","kaumbete","lyrics"], grad: ["#11998e","#38ef7d"] },
  { id: "alusa", ytId: "9h3k2X1a8cE", title: "BIEN - Alusa Continua", artist: "Bien", duration: "52:25", bpm: 98, tags: ["bien","alusa"], grad: ["#4568dc","#b06ab3"] },
  { id: "okay", ytId: "8bHjB7f8h0A", title: "Bien - I'll Be Okay", artist: "Bien", duration: "3:19", bpm: 100, tags: ["bien","okay"], grad: ["#f7971e","#ffd200"] },
  { id: "muni", ytId: "fJ9rUzIMcZQ", title: "Bien, Muni Long - I'll Be Okay (Remix)", artist: "GryffinVEVO", duration: "3:28", bpm: 100, tags: ["bien","muni"], grad: ["#8e2de2","#4a00e0"] },
  { id: "gambler", ytId: "7h2yYVv3Z0A", title: "Kenny Rogers - The Gambler", artist: "Kenny Rogers", duration: "3:30", bpm: 88, tags: ["kenny","gambler"], grad: ["#134e5e","#71b280"] },
  { id: "daima", ytId: "JGwWNGJdvx8", title: "Daima Mkenya", artist: "Eric Wainaina", duration: "4:12", bpm: 92, tags: ["daima","mkenya"], grad: ["#f12711","#f5af19"] },
  { id: "tie", ytId: "60ItHLz5WEA", title: "Gryffin, Elley Duhé - Tie Me Down", artist: "NewMelody", duration: "3:39", bpm: 96, tags: ["tie me down","gryffin"], grad: ["#ee0979","#ff6a00"] },
];
const INITIAL_HISTORY = ["kaumbete","lyrics tie me down","bien","NIKO NA SAFARICO...","Daima Mkenya by Eri...","SHUSHA NYAVU"];

let ytP: Promise<any> | null = null;
function loadYT(): Promise<any> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (ytP) return ytP;
  ytP = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(window.YT); };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(s);
  });
  return ytP;
}
loadYT();

function extractId(input: string): string | null {
  const s = input.trim();
  const pats = [/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/, /^([A-Za-z0-9_-]{11})$/];
  for (const p of pats) { const m = s.match(p); if (m) return m[1]; }
  return null;
}

function Deck({ deckKey, deck, onTogglePlay, onSeek, onSpeed, onLoop, onFx, onFlanger, onSync, accent, onApi }: {
  deckKey: "A" | "B"; deck: DeckState; accent: string;
  onTogglePlay: (f?: boolean) => void; onSeek: (t: number, commit: boolean, d?: number) => void;
  onSpeed: (s: number) => void; onLoop: (l: number) => void; onFx: (k: "echo" | "reverb" | "flanger", v: number) => void;
  onFlanger: (v: number) => void; onSync: () => void;
  onApi: (key: string, api: YTPlayer) => void;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const wantPlay = useRef(false);
  const [ready, setReady] = useState(false);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef({ down: false, x: 0, s: 0 });

  useEffect(() => {
    onApi(deckKey, {
      play: () => { wantPlay.current = true; playerRef.current?.playVideo?.(); },
      pause: () => { wantPlay.current = false; playerRef.current?.pauseVideo?.(); },
      seek: (s) => playerRef.current?.seekTo?.(s, true),
      setVolume: (v) => playerRef.current?.setVolume?.(v),
    });
  }, [deckKey, onApi]);

  useEffect(() => {
    const t = deck.track; if (!t) return;
    const id = t.ytId || "3JZ_D3ELwOQ";
    loadYT().then((YT) => {
      if (!mountRef.current) return;
      if (!playerRef.current) {
        mountRef.current.innerHTML = "";
        const el = document.createElement("div"); el.style.width = "100%"; el.style.height = "100%";
        mountRef.current.appendChild(el);
        playerRef.current = new YT.Player(el, {
          videoId: id, width: "100%", height: "100%",
          playerVars: { autoplay: 1, controls: 0, modestbranding: 1, rel: 0, playsinline: 1, enablejsapi: 1 },
          events: {
            onReady: (e: any) => { setReady(true); if (wantPlay.current || deck.isPlaying) e.target.playVideo(); },
          },
        });
      } else {
        playerRef.current.loadVideoById?.(id);
        if (wantPlay.current || deck.isPlaying) playerRef.current.playVideo?.();
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck.track?.id, deck.track?.ytId]);

  useEffect(() => {
    if (!ready || !playerRef.current) return;
    wantPlay.current = deck.isPlaying;
    if (deck.isPlaying) playerRef.current.playVideo?.();
    else playerRef.current.pauseVideo?.();
  }, [deck.isPlaying, ready]);

  useEffect(() => {
    if (!deck.track) return;
    const id = setInterval(() => {
      const p = playerRef.current;
      if (p?.getCurrentTime && p?.getDuration) {
        const t = p.getCurrentTime(); const d = p.getDuration();
        if (d > 0) onSeek(t, false, d);
      }
    }, 300);
    return () => clearInterval(id);
  }, [deck.track, onSeek]);

  const onDown = (e: React.MouseEvent) => { if (stripRef.current) dragRef.current = { down: true, x: e.pageX, s: stripRef.current.scrollLeft }; };
  const onMove = (e: React.MouseEvent) => { if (dragRef.current.down && stripRef.current) stripRef.current.scrollLeft = dragRef.current.s - (e.pageX - dragRef.current.x); };
  const stop = () => { dragRef.current.down = false; };

  const prog = deck.duration > 0 ? Math.min(100, (deck.currentTime / deck.duration) * 100) : 0;
  const fmt = (s: number) => { const x = Math.max(0, Math.floor(s || 0)); return `${Math.floor(x / 60)}:${String(x % 60).padStart(2, "0")}`; };

  return (
    <div className="vd-deck">
      <div className="vd-stage">
        {!deck.track && (
          <div className="vd-idle">
            <div className="vd-vinyl" />
            <div className="vd-flanger">
              <span className="lbl">FLANGER {deck.flanger}%</span>
              <input type="range" min={0} max={100} value={deck.flanger} onChange={(e) => onFlanger(Number(e.target.value))} />
              <span className="lbl">Deck {deckKey} idle</span>
            </div>
          </div>
        )}
        <div ref={mountRef} className="vd-yt" style={{ opacity: deck.track ? 1 : 0 }} />
        {deck.track && (
          <>
            <div className="vd-ovt">
              <div className="vd-meta">
                <div className="vd-title">{deck.track.title}</div>
                <div className="vd-sub">{deck.track.artist} • {deck.bpm} BPM</div>
              </div>
              <div className="vd-icons"><button className="vd-ovb">CC</button><button className="vd-ovb">⚙</button></div>
            </div>
            <button className="vd-play" onClick={() => onTogglePlay()}>{deck.isPlaying ? "❚❚" : "▶"}</button>
            <div className="vd-ovbot">
              <span className="vd-time">{fmt(deck.currentTime)} / {fmt(deck.duration || 199)}</span>
              <div className="vd-prog" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); onSeek(((e.clientX - r.left) / r.width) * (deck.duration || 199), true); }}>
                <div style={{ width: `${prog}%` }} />
              </div>
              <span className="vd-bpm">{deck.bpm} BPM</span>
            </div>
          </>
        )}
      </div>

      <div className="vd-strip" ref={stripRef} onMouseDown={onDown} onMouseMove={onMove} onMouseLeave={stop} onMouseUp={stop}
           onWheel={(e) => { if (stripRef.current) stripRef.current.scrollLeft += e.deltaY; }}>
        <button className="vd-pad on" style={{ background: accent, color: "#06080c" }} onClick={() => onTogglePlay()}>{deck.isPlaying ? "PAUSE" : "PLAY"}</button>
        <button className="vd-pad" onClick={() => { onSeek(0, true); onTogglePlay(true); }}>CUE</button>
        <button className="vd-pad" onClick={onSync}>SYNC</button>
        <div className="vd-sep" />
        <button className="vd-pad" onClick={() => onSpeed(deck.speed === 1 ? 0.5 : deck.speed === 0.5 ? 1.5 : deck.speed === 1.5 ? 2 : 1)}>TEMPO {deck.speed}x</button>
        <div className="vd-sep" />
        {[1, 2, 4, 8, 16].map((l) => (
          <button key={l} className={`vd-pad ${deck.loop === l ? "on" : ""}`} onClick={() => onLoop(l)}>{l}</button>
        ))}
        <div className="vd-sep" />
        <button className="vd-pad" onClick={() => onFx("echo", deck.echo > 0 ? 0 : 50)}>ECHO</button>
        <button className="vd-pad" onClick={() => onFx("reverb", deck.reverb > 0 ? 0 : 50)}>REVERB</button>
        <button className="vd-pad" onClick={() => onFx("flanger", deck.flanger > 0 ? 0 : 50)}>FLANGER</button>
      </div>
    </div>
  );
}

export default function App() {
  const [history, setHistory] = useState<string[]>(INITIAL_HISTORY);
  const [query, setQuery] = useState("kaumbete");
  const [tab, setTab] = useState<"yt" | "fav" | "queue">("yt");
  const [favs, setFavs] = useState<Set<string>>(() => new Set(["kaumbete"]));
  const [custom, setCustom] = useState<Track[]>([]);
  const [queue, setQueue] = useState<Track[]>([]);
  const [autoMix, setAutoMix] = useState(true);
  const [crossfader, setCrossfader] = useState(50);
  const [toast, setToast] = useState("");

  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(""), 2000); };

  const [deckA, setDeckA] = useState<DeckState>({ track: null, isPlaying: false, currentTime: 0, duration: 0, bpm: 102, speed: 1, loop: 4, echo: 0, reverb: 0, flanger: 25, low: 0, mid: 0, filter: 100, gain: 100 });
  const [deckB, setDeckB] = useState<DeckState>({ track: null, isPlaying: false, currentTime: 0, duration: 0, bpm: 98, speed: 1, loop: 4, echo: 0, reverb: 0, flanger: 40, low: 0, mid: 0, filter: 100, gain: 100 });

  const apiRef = useRef<{ A?: YTPlayer; B?: YTPlayer }>({});
  const onApi = (k: string, api: YTPlayer) => { if (k === "A") apiRef.current.A = api; else apiRef.current.B = api; };

  const all = useMemo(() => [...custom, ...CATALOG], [custom]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = all;
    if (tab === "fav") list = list.filter((t) => favs.has(t.id));
    if (!q) return list;
    return list.filter((t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q) || t.tags.some((g) => g.includes(q)));
  }, [all, query, tab, favs]);

  const loadTrack = (deck: "A" | "B", track: Track, auto = true) => {
    const setter = deck === "A" ? setDeckA : setDeckB;
    setter((d) => ({ ...d, track, currentTime: 0, duration: 199, bpm: track.bpm, isPlaying: auto }));
    if (auto) setTimeout(() => apiRef.current[deck]?.play?.(), 20);
  };

  const runSearch = (val: string) => {
    const clean = val.trim(); setQuery(clean);
    if (!clean) return;
    setHistory((h) => [clean, ...h.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, 12));
    const id = extractId(clean);
    if (id) {
      const t: Track = { id: `yt-${id}`, ytId: id, title: `YouTube (${id})`, artist: "YouTube", duration: "3:30", bpm: 100, tags: ["youtube"], grad: ["#ff6b00","#ff2a55"] };
      setCustom((c) => [t, ...c]);
      loadTrack("A", t, true);
    }
  };

  const toggle = (deck: "A" | "B", force?: boolean) => {
    const setter = deck === "A" ? setDeckA : setDeckB;
    const cur = deck === "A" ? deckA : deckB;
    const next = typeof force === "boolean" ? force : !cur.isPlaying;
    setter((d) => ({ ...d, isPlaying: next }));
    if (next) apiRef.current[deck]?.play?.(); else apiRef.current[deck]?.pause?.();
  };

  const sync = (deck: "A" | "B") => {
    if (deck === "A") { setDeckB((d) => ({ ...d, bpm: deckA.bpm })); showToast("B synced to A"); }
    else { setDeckA((d) => ({ ...d, bpm: deckB.bpm })); showToast("A synced to B"); }
  };

  const waveRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = waveRef.current; if (!c) return;
    const ctx = c.getContext("2d")!; let raf = 0; let tick = 0;
    const draw = () => {
      tick++;
      const w = (c.width = c.clientWidth * 2); const h = (c.height = c.clientHeight * 2);
      ctx.fillStyle = "#07090d"; ctx.fillRect(0, 0, w, h);
      const bars = 180; const bw = w / bars; const mid = h / 2;
      const aA = deckA.isPlaying ? 1 : 0.35; const aB = deckB.isPlaying ? 1 : 0.35;
      ctx.fillStyle = "#ff2b55";
      for (let i = 0; i < bars; i++) {
        const x = i * bw;
        const wave = Math.abs(Math.sin(i * 0.23 + tick * 0.12 * (deckA.isPlaying ? 2.4 : 0.4))) * Math.abs(Math.cos(i * 0.07 + tick * 0.04));
        const amp = (6 + wave * 42) * aA;
        ctx.fillRect(x + 1, mid - 2 - amp, Math.max(2, bw - 2.2), amp);
      }
      ctx.fillStyle = "#ff8a00";
      for (let i = 0; i < bars; i++) {
        const x = i * bw;
        const wave = Math.abs(Math.cos(i * 0.21 + tick * 0.11 * (deckB.isPlaying ? 2.3 : 0.4))) * Math.abs(Math.sin(i * 0.06 + tick * 0.05));
        const amp = (6 + wave * 42) * aB;
        ctx.fillRect(x + 1, mid + 2, Math.max(2, bw - 2.2), amp);
      }
      ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.fillRect(w * 0.5 - 1.5, 0, 3, h);
      raf = requestAnimationFrame(draw);
    };
    draw(); return () => cancelAnimationFrame(raf);
  }, [deckA.isPlaying, deckB.isPlaying]);

  return (
    <div className="vd-root">
      <style>{CSS}</style>

      <header className="vd-header">
        <div className="vd-hl">
          <div className="vd-logo"><span>VIBE</span><span>DJ</span></div>
          <span className="vd-tag">The most fun and easy DJ app</span>
        </div>
        <div className="vd-hl">
          <button className="vd-rec"><span style={{ color: "#ff2b55" }}>●</span> REC</button>
          <button className="vd-ib">⚙</button>
          <button className="vd-ib">⛶</button>
        </div>
        <div className="vd-hr">
          <span className="vd-user">DJ Kaguru</span>
          <button className="vd-pro">Upgrade to PRO</button>
          <button className="vd-ib">?</button>
        </div>
      </header>

      <div className="vd-wave"><canvas ref={waveRef} /></div>

      <main className="vd-mid">
        <Deck deckKey="A" deck={deckA} accent="#00c2ff" onApi={onApi}
          onTogglePlay={(f) => toggle("A", f)}
          onSeek={(t, _c, d) => setDeckA((x) => ({ ...x, currentTime: t, duration: d || x.duration || 199 }))}
          onSpeed={(s) => setDeckA((x) => ({ ...x, speed: s }))}
          onLoop={(l) => setDeckA((x) => ({ ...x, loop: l }))}
          onFx={(k, v) => setDeckA((x) => ({ ...x, [k]: v }))}
          onFlanger={(v) => setDeckA((x) => ({ ...x, flanger: v }))}
          onSync={() => sync("A")} />

        <section className="vd-mix">
          <h4>AUTO MIX</h4>
          <div className="vd-faders">
            <div className="vd-fad"><div className="vd-fad-box"><input type="range" min={-12} max={12} value={deckA.mid} onChange={(e) => { const v = Number(e.target.value); setDeckA((d) => ({ ...d, mid: v })); setDeckB((d) => ({ ...d, mid: v })); }} /></div><span>Mid</span></div>
            <div className="vd-fad"><div className="vd-fad-box"><input type="range" min={-12} max={12} value={deckA.low} onChange={(e) => { const v = Number(e.target.value); setDeckA((d) => ({ ...d, low: v })); setDeckB((d) => ({ ...d, low: v })); }} /></div><span>Bass</span></div>
            <div className="vd-fad"><div className="vd-fad-box"><input type="range" min={0} max={100} value={deckA.filter} onChange={(e) => { const v = Number(e.target.value); setDeckA((d) => ({ ...d, filter: v })); setDeckB((d) => ({ ...d, filter: v })); }} /></div><span>Filter</span></div>
          </div>
          <button className={`vd-auto ${autoMix ? "on" : ""}`} onClick={() => setAutoMix((a) => !a)}>{autoMix ? "AUTO ON" : "AUTO OFF"}</button>
          <div className="vd-cross"><input type="range" min={0} max={100} value={crossfader} onChange={(e) => setCrossfader(Number(e.target.value))} /></div>
        </section>

        <Deck deckKey="B" deck={deckB} accent="#ff8a00" onApi={onApi}
          onTogglePlay={(f) => toggle("B", f)}
          onSeek={(t, _c, d) => setDeckB((x) => ({ ...x, currentTime: t, duration: d || x.duration || 199 }))}
          onSpeed={(s) => setDeckB((x) => ({ ...x, speed: s }))}
          onLoop={(l) => setDeckB((x) => ({ ...x, loop: l }))}
          onFx={(k, v) => setDeckB((x) => ({ ...x, [k]: v }))}
          onFlanger={(v) => setDeckB((x) => ({ ...x, flanger: v }))}
          onSync={() => sync("B")} />
      </main>

      <section className="vd-lib">
        <aside className="vd-rail">
          <button className={`vd-rbtn ${tab === "fav" ? "on" : ""}`} onClick={() => setTab("fav")}>★</button>
          <button className={`vd-rbtn ${tab === "yt" ? "on" : ""}`} onClick={() => setTab("yt")}>▶</button>
          <button className={`vd-rbtn ${tab === "queue" ? "on" : ""}`} onClick={() => setTab("queue")}>☰</button>
        </aside>

        <aside className="vd-hist">
          <h5>Search history :</h5>
          {history.map((h, i) => (
            <button key={i} className={`vd-hitem ${query.toLowerCase() === h.toLowerCase() ? "on" : ""}`} onClick={() => runSearch(h)}>{h}</button>
          ))}
        </aside>

        <div className="vd-brow">
          <div className="vd-btop">
            <div className="vd-sbox">
              <span>🔍</span>
              <input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") runSearch(query); }} placeholder="Search or paste a YouTube URL..." />
              {query && <button style={{ background: "transparent", border: "none", color: "#8b94a8", cursor: "pointer" }} onClick={() => setQuery("")}>✕</button>}
            </div>
            <div className="vd-bacts">
              <button className="vd-tool">⇅</button>
              <button className="vd-tool">▦</button>
              <button className="vd-autopl" onClick={() => { setQueue(filtered.slice(0, 6)); if (filtered[0]) loadTrack("A", filtered[0], true); if (filtered[1]) setTimeout(() => loadTrack("B", filtered[1], true), 300); showToast("AutoMix started"); }}>AutoMix playlist</button>
            </div>
          </div>

          {tab === "queue" ? (
            <div style={{ padding: 12, overflowY: "auto" }}>
              {queue.length === 0 ? <div style={{ color: "#8b94a8", padding: 20, textAlign: "center" }}>Queue is empty.</div> :
                queue.map((t, i) => (
                  <div key={i} style={{ padding: 6, background: "#121620", borderRadius: 6, marginBottom: 6, display: "flex", justifyContent: "space-between", fontSize: 12, cursor: "pointer" }} onClick={() => loadTrack("A", t, true)}>
                    <span>{i + 1}. {t.title}</span><span style={{ color: "#ff8a00" }}>{t.artist}</span>
                  </div>
                ))}
            </div>
          ) : (
            <div className="vd-grid">
              {filtered.map((t) => {
                const fav = favs.has(t.id);
                return (
                  <div key={t.id} className="vd-card" onClick={() => loadTrack("A", t, true)}>
                    <div className="vd-thumb" style={{ background: `linear-gradient(135deg, ${t.grad[0]}, ${t.grad[1]})` }}>
                      {t.ytId && <img src={`https://img.youtube.com/vi/${t.ytId}/mqdefault.jpg`} alt={t.title} loading="lazy" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />}
                      <span className="vd-dur">{t.duration}</span>
                      <div className="vd-hov">
                        <button className="vd-ha" onClick={(e) => { e.stopPropagation(); loadTrack("A", t, true); }}>Play A</button>
                        <button className="vd-hb" onClick={(e) => { e.stopPropagation(); loadTrack("B", t, true); }}>Play B</button>
                        <button className="vd-hq" onClick={(e) => { e.stopPropagation(); setQueue((q) => [...q, t]); showToast("Queued"); }}>+ Queue</button>
                      </div>
                    </div>
                    <div className="vd-cinfo">
                      <div className="vd-art">{t.artist}</div>
                      <div className="vd-crow">
                        <div className="vd-ctit">{t.title}</div>
                        <button className={`vd-fav ${fav ? "on" : ""}`} onClick={(e) => { e.stopPropagation(); setFavs((s) => { const n = new Set(s); n.has(t.id) ? n.delete(t.id) : n.add(t.id); return n; }); }}>♥</button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {toast && <div className="vd-toast">{toast}</div>}
    </div>
  );
}
