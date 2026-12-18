import React, { useState, useEffect, useRef, useMemo } from "react";

type Track = {
  id: string; ytId?: string; title: string; artist: string;
  duration: string; bpm: number; tags: string[]; grad: [string, string];
};
type FxKey = "flanger" | "reverb" | "echo" | "delay";
type DeckState = {
  track: Track | null; isPlaying: boolean; currentTime: number; duration: number;
  bpm: number; speed: number; loop: number;
  flanger: number; reverb: number; echo: number; delay: number;
  low: number; mid: number; high: number; filter: number; gain: number; level: number;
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
.vd-root {
  position: fixed; inset: 0; width: 100vw; height: 100vh;
  background: radial-gradient(120% 90% at 50% 0%, #131a2a 0%, #07090e 62%);
  color: #eef1f7;
  font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif;
  display: flex; flex-direction: column; overflow: hidden;
  user-select: none; text-align: left;
}
.vd-root * { box-sizing: border-box; }

/* Header */
.vd-header {
  height: 44px; background: rgba(13, 17, 26, 0.94);
  border-bottom: 1px solid rgba(255,255,255,0.06);
  display: grid; grid-template-columns: 1fr auto 1fr; align-items: center;
  padding: 0 14px; flex-shrink: 0; backdrop-filter: blur(10px);
}
.vd-logo { font-weight: 900; font-size: 17px; letter-spacing: 0.5px; display: flex; gap: 2px; }
.vd-logo span:first-child { color: #fff; }
.vd-logo span:last-child { color: #ff7a1a; }
.vd-hl { display: flex; align-items: center; gap: 10px; justify-self: start; }
.vd-hr { display: flex; align-items: center; gap: 8px; justify-self: end; }
.vd-hcenter { display: flex; align-items: center; gap: 8px; justify-self: center; }
.vd-tag { font-size: 11px; color: #7e89a3; }

.vd-rec {
  background: rgba(255, 45, 85, 0.12); color: #ff4d6d;
  border: 1px solid rgba(255, 45, 85, 0.35); border-radius: 999px;
  padding: 4px 12px; font-size: 11px; font-weight: 700;
  cursor: pointer; display: flex; align-items: center; gap: 6px;
  min-width: 76px; justify-content: center; transition: all .15s;
}
.vd-rec:hover { background: rgba(255, 45, 85, 0.22); border-color: #ff4d6d; }
.vd-rec.on { background: #ff2d55; color: #fff; border-color: #ff2d55; animation: vdpulse 1s infinite; }
@keyframes vdpulse { 0%,100% { opacity: 1; } 50% { opacity: .65; } }
.vd-ib {
  background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08);
  color: #b8c2d6; font-size: 14px; width: 28px; height: 28px;
  border-radius: 8px; cursor: pointer; display: flex; align-items: center; justify-content: center;
  transition: all .15s;
}
.vd-ib:hover { background: rgba(255,255,255,0.09); color: #fff; border-color: rgba(255,255,255,0.18); }

/* Top Waveform */
.vd-wave {
  height: 50px; background: #06080d;
  border-bottom: 1px solid rgba(255,255,255,0.05);
  flex-shrink: 0;
}
.vd-wave canvas { width: 100%; height: 100%; display: block; }

/* Middle */
.vd-mid {
  flex: 1.32 1 0; min-height: 0;
  display: grid; grid-template-columns: minmax(0,1fr) 232px minmax(0,1fr);
  gap: 10px; padding: 10px 12px; overflow: hidden;
}

/* Deck */
.vd-deck { display: flex; flex-direction: column; gap: 6px; min-width: 0; min-height: 0; overflow: hidden; }

.vd-dhead {
  height: 26px; flex-shrink: 0; display: flex; align-items: center; gap: 8px;
  padding: 0 8px; background: rgba(15,20,31,0.92);
  border: 1px solid rgba(255,255,255,0.07); border-radius: 9px;
}
.vd-badge {
  font-size: 10px; font-weight: 900; padding: 2px 7px; border-radius: 5px;
  color: #07090e; flex-shrink: 0;
}
.vd-dtitle {
  flex: 1; min-width: 0; font-size: 11.5px; font-weight: 700; color: #eef1f7;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.vd-dmeta { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
.vd-pill {
  background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.08);
  border-radius: 999px; padding: 1px 8px; font-size: 9.5px; font-weight: 800;
  color: #cbd5e1; font-variant-numeric: tabular-nums; white-space: nowrap;
}
.vd-pill.bpm { color: #ff9d3b; }

.vd-dbody { flex: 1; min-height: 0; display: flex; gap: 6px; overflow: hidden; }
.vd-dbody.rev { flex-direction: row-reverse; }

/* FX Column */
.vd-fxcol {
  width: 96px; flex-shrink: 0;
  display: flex; flex-direction: column; gap: 5px;
  padding: 6px; overflow: hidden;
  background: linear-gradient(180deg, #131927 0%, #0c1019 100%);
  border: 1px solid rgba(255,255,255,0.08); border-radius: 12px;
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.04);
}
.vd-fx-head {
  font-size: 8px; font-weight: 800; letter-spacing: 1px; color: #8893ab;
  text-align: center; text-transform: uppercase;
}
.vd-fx-tabs { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; }
.vd-fx-tab {
  background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.09);
  border-radius: 6px; padding: 4px 2px; font-size: 8px; font-weight: 800;
  color: #aab4c8; cursor: pointer; text-align: center; letter-spacing: 0.3px;
  transition: all .12s;
}
.vd-fx-tab:hover { color: #fff; border-color: rgba(255,255,255,0.22); }
.vd-fx-tab.on { color: #07090e; border-color: transparent; box-shadow: 0 0 10px rgba(255,122,26,0.35); }
.vd-fx-mix { display: flex; flex-direction: column; gap: 2px; }
.vd-fx-mix .lbl {
  display: flex; justify-content: space-between; font-size: 7.5px;
  font-weight: 800; color: #8893ab; letter-spacing: 0.4px;
}
.vd-fx-mix .lbl b { color: #ff9d3b; }
.vd-fx-mix input { width: 100%; height: 4px; margin: 0; accent-color: #ff7a1a; cursor: ew-resize; }

/* XY Pad */
.vd-xy-labels {
  display: flex; justify-content: space-between; align-items: center;
  gap: 8px; font-size: 7.5px; font-weight: 800; color: #8893ab;
  margin-bottom: 3px; letter-spacing: 0.5px;
}
.vd-xy {
  position: relative; width: 100%; height: 54px;
  background: #080b12; border: 1px solid #232c40;
  border-radius: 7px; overflow: hidden; cursor: crosshair; touch-action: none;
}
.vd-xy-grid {
  position: absolute; inset: 0;
  background-image:
    linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px);
  background-size: 12px 12px; pointer-events: none;
}
.vd-xy-line-h, .vd-xy-line-v { position: absolute; background: rgba(255,122,26,0.7); pointer-events: none; }
.vd-xy-line-h { left: 0; right: 0; height: 1px; }
.vd-xy-line-v { top: 0; bottom: 0; width: 1px; }
.vd-xy-dot {
  position: absolute; width: 12px; height: 12px; border-radius: 50%;
  border: 2px solid #ff8a00; background: rgba(255,122,26,0.35);
  transform: translate(-50%, -50%); pointer-events: none;
  box-shadow: 0 0 10px rgba(255,122,26,0.95);
}

/* Stage */
.vd-stage {
  position: relative; flex: 1; min-width: 0; min-height: 0;
  background: #070a10; border-radius: 12px; overflow: hidden;
  border: 1px solid rgba(255,255,255,0.08);
  box-shadow: 0 10px 28px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.05);
}
.vd-yt { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 1; }
.vd-yt iframe { width: 100% !important; height: 100% !important; border: none; pointer-events: none; }

/* Idle platter */
.vd-idle {
  position: absolute; inset: 0; z-index: 2;
  display: flex; align-items: center; justify-content: center;
  background: radial-gradient(circle at 50% 45%, #172033 0%, #070a10 72%);
}
.vd-platter-wrap { position: relative; display: flex; align-items: center; justify-content: center; }
.vd-platter {
  width: 126px; height: 126px; border-radius: 50%; position: relative;
  background: repeating-radial-gradient(circle, #202636 0 2px, #0d1119 3px 5px);
  border: 3px solid rgba(255,255,255,0.16);
  animation: vdspin 5s linear infinite;
}
.vd-platter::after {
  content: ""; position: absolute; inset: 33%; border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #ff9d3b, #ff2d55 75%);
  box-shadow: 0 0 18px rgba(255,122,26,0.55);
}
.vd-tonearm {
  position: absolute; right: -34px; top: -6px; width: 5px; height: 74px;
  background: linear-gradient(180deg, #e5e7eb, #6b7280);
  border-radius: 3px; transform-origin: top center; transform: rotate(24deg);
  box-shadow: 0 2px 8px rgba(0,0,0,0.6);
}
.vd-tonearm::before {
  content: ""; position: absolute; top: -5px; left: -3px; width: 11px; height: 11px;
  border-radius: 50%; background: #9ca3af; border: 1px solid #4b5563;
}
@keyframes vdspin { to { transform: rotate(360deg); } }
.vd-idle-cap {
  position: absolute; bottom: 8px; left: 0; right: 0; text-align: center;
  font-size: 9px; font-weight: 700; letter-spacing: 0.5px; color: #7e89a3;
  text-transform: uppercase;
}

/* Stage overlays */
.vd-icons {
  position: absolute; top: 8px; right: 8px; z-index: 6;
  display: flex; gap: 5px;
}
.vd-ovb {
  background: rgba(8,12,18,0.78); color: #d5dbe8;
  border: 1px solid rgba(255,255,255,0.1); border-radius: 7px;
  width: 26px; height: 26px; font-size: 11px; cursor: pointer;
  backdrop-filter: blur(6px);
}
.vd-play {
  position: absolute; inset: 0; margin: auto;
  width: 52px; height: 52px; border-radius: 50%;
  background: rgba(10,14,22,0.82); backdrop-filter: blur(6px);
  border: 2px solid rgba(255,255,255,0.85); color: #fff; font-size: 18px;
  cursor: pointer; z-index: 7; display: flex; align-items: center; justify-content: center;
  transition: transform .15s, background .15s;
}
.vd-play:hover { transform: scale(1.07); background: #ff7a1a; border-color: #ff7a1a; color: #07090e; }
.vd-ovbot {
  position: absolute; left: 8px; right: 8px; bottom: 8px; z-index: 6;
  background: rgba(8,12,18,0.84); backdrop-filter: blur(8px);
  border: 1px solid rgba(255,255,255,0.07);
  padding: 5px 9px; border-radius: 9px;
  display: flex; align-items: center; gap: 8px;
}
.vd-time {
  font-size: 10px; font-variant-numeric: tabular-nums;
  color: #d5dbe8; white-space: nowrap; font-weight: 600;
}
.vd-prog {
  flex: 1; height: 5px; background: rgba(255,255,255,0.14);
  border-radius: 999px; overflow: hidden; cursor: pointer;
}
.vd-prog > div { height: 100%; background: linear-gradient(90deg, #ff7a1a, #ff2d55); border-radius: 999px; }

/* Bottom strip */
.vd-strip {
  height: 36px; flex-shrink: 0;
  display: flex; gap: 5px; align-items: center;
  background: rgba(15,20,31,0.92);
  border: 1px solid rgba(255,255,255,0.07);
  border-radius: 10px; padding: 0 7px;
  overflow-x: auto; overflow-y: hidden; white-space: nowrap;
  scrollbar-width: thin;
}
.vd-strip::-webkit-scrollbar { height: 3px; }
.vd-strip::-webkit-scrollbar-thumb { background: #2d364a; border-radius: 2px; }
.vd-pad {
  flex: 0 0 auto; background: rgba(255,255,255,0.04); color: #c7d0e0;
  border: 1px solid rgba(255,255,255,0.09); border-radius: 7px;
  padding: 4px 9px; font-size: 10px; font-weight: 700; cursor: pointer;
  line-height: 1.1; transition: all .12s;
}
.vd-pad:hover { border-color: #ff7a1a; color: #fff; background: rgba(255,122,26,0.12); }
.vd-pad.on { color: #07090e; border-color: transparent; }
.vd-pad.big {
  padding: 5px 14px; font-size: 11px; font-weight: 800; border-radius: 8px;
}
.vd-sep { width: 1px; height: 16px; background: rgba(255,255,255,0.1); flex: 0 0 auto; }
.vd-lbl { font-size: 8px; font-weight: 800; color: #7e89a3; letter-spacing: 0.5px; flex: 0 0 auto; }
.vd-tempo {
  display: flex; align-items: center; gap: 5px; flex: 0 0 auto;
  background: rgba(255,255,255,0.03);
  border: 1px solid rgba(255,255,255,0.07);
  border-radius: 7px; padding: 2px 7px; height: 24px;
}
.vd-tempo span { font-size: 8.5px; font-weight: 800; color: #8893ab; letter-spacing: 0.5px; }
.vd-tempo input { width: 64px; height: 4px; margin: 0; cursor: ew-resize; }
.vd-tempo b { font-size: 10px; font-weight: 800; color: #ff8a00; min-width: 34px; text-align: right; font-variant-numeric: tabular-nums; }

/* Center Mixer */
.vd-mix {
  background: linear-gradient(180deg, #131927 0%, #0c1019 100%);
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 14px; padding: 8px;
  display: flex; flex-direction: column; align-items: stretch; justify-content: space-between;
  min-height: 0; overflow: hidden; gap: 6px;
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.04), 0 10px 28px rgba(0,0,0,0.4);
}
.vd-mix h4 {
  font-size: 9px; font-weight: 800; color: #ff8a00;
  letter-spacing: 1px; text-align: center; margin: 0; text-transform: uppercase;
}
.vd-mix-mid {
  flex: 1; min-height: 0;
  display: grid; grid-template-columns: 62px 1fr 62px;
  gap: 4px; align-items: stretch;
}
.vd-eq-col { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; }
.vd-fadcol { display: flex; gap: 8px; justify-content: center; align-items: stretch; height: 100%; padding: 2px 0; }
.vd-fad { display: flex; flex-direction: column; align-items: center; gap: 3px; min-height: 0; flex: 1; }
.vd-fad-slider { flex: 1; width: 16px; display: flex; align-items: center; justify-content: center; overflow: hidden; }
.vd-fad-slider input { width: 80px; transform: rotate(-90deg); margin: 0; cursor: ns-resize; }
.vd-fad span { font-size: 8px; font-weight: 800; color: #8893ab; }
.vd-cross { width: 100%; }
.vd-cross-labels {
  display: flex; justify-content: space-between; font-size: 7.5px;
  font-weight: 800; color: #7e89a3; margin-bottom: 2px;
}
.vd-cross input { width: 100%; accent-color: #ff7a1a; margin: 0; cursor: ew-resize; }

/* Knob */
.vd-knob-wrap { display: flex; flex-direction: column; align-items: center; gap: 2px; user-select: none; }
.vd-knob {
  position: relative; border-radius: 50%; cursor: ns-resize; touch-action: none;
  display: flex; align-items: center; justify-content: center; flex-shrink: 0;
  filter: drop-shadow(0 3px 6px rgba(0,0,0,0.5));
}
.vd-knob-ring { position: absolute; inset: 0; border-radius: 50%; }
.vd-knob-body {
  position: absolute; inset: 3.5px; border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #232b3d, #0f131c 75%);
  border: 1px solid rgba(255,255,255,0.12);
}
.vd-knob-ind {
  position: absolute; left: 50%; bottom: 50%;
  width: 2px; height: 42%; margin-left: -1px;
  background: #eef1f7; border-radius: 1px; transform-origin: 50% 100%;
}
.vd-knob-lbl { font-size: 7.5px; font-weight: 700; color: #96a1b8; letter-spacing: 0.2px; }

/* Library */
.vd-lib {
  flex: 1 1 0; min-height: 0;
  display: grid; grid-template-columns: 44px 170px minmax(0,1fr);
  background: #080b11; border-top: 1px solid rgba(255,255,255,0.06);
  overflow: hidden;
}
.vd-rail {
  background: #0c1018; border-right: 1px solid rgba(255,255,255,0.05);
  display: flex; flex-direction: column; align-items: center; padding: 10px 0; gap: 8px;
}
.vd-rbtn {
  width: 32px; height: 32px; border-radius: 9px;
  background: transparent; border: none; color: #7e89a3; font-size: 14px;
  cursor: pointer; transition: all .15s;
}
.vd-rbtn:hover { background: rgba(255,255,255,0.06); color: #fff; }
.vd-rbtn.on { background: linear-gradient(135deg, #ff7a1a, #ff5e00); color: #07090e; box-shadow: 0 0 12px rgba(255,122,26,0.35); }
.vd-hist {
  background: #0b0f17; border-right: 1px solid rgba(255,255,255,0.05);
  padding: 10px 8px; overflow-y: auto;
}
.vd-hist h5 {
  font-size: 10.5px; color: #7e89a3; margin-bottom: 8px;
  font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px;
}
.vd-hitem {
  width: 100%; text-align: left; background: transparent; border: none;
  color: #cbd5e1; font-size: 11.5px; padding: 6px 8px; border-radius: 6px;
  cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  transition: all .12s;
}
.vd-hitem:hover, .vd-hitem.on { background: rgba(255,122,26,0.12); color: #ff9d3b; }

.vd-brow { display: flex; flex-direction: column; min-width: 0; min-height: 0; overflow: hidden; }
.vd-btop {
  height: 42px; flex-shrink: 0; background: #0c1018;
  border-bottom: 1px solid rgba(255,255,255,0.05);
  display: flex; align-items: center; justify-content: space-between;
  padding: 0 12px; gap: 10px;
}
.vd-sbox {
  display: flex; align-items: center; gap: 6px;
  background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.09);
  border-radius: 9px; padding: 5px 10px; width: 320px; max-width: 50%;
}
.vd-sbox input { background: transparent; border: none; outline: none; color: #fff; font-size: 12px; width: 100%; }
.vd-bacts { display: flex; gap: 6px; align-items: center; }
.vd-tool {
  background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.09);
  color: #b7c0d2; border-radius: 8px; padding: 5px 9px; font-size: 11px; cursor: pointer;
}
.vd-tool:hover { border-color: rgba(255,255,255,0.2); color: #fff; }
.vd-autopl {
  background: linear-gradient(135deg, #ff7a1a, #ff5e00); color: #fff;
  border: none; border-radius: 8px; padding: 5px 12px;
  font-size: 11px; font-weight: 800; cursor: pointer;
  box-shadow: 0 2px 10px rgba(255,122,26,0.3);
}
.vd-autopl:hover { filter: brightness(1.08); }

.vd-grid {
  flex: 1; min-height: 0; overflow-y: auto; padding: 12px;
  display: grid; grid-template-columns: repeat(auto-fill, minmax(178px, 1fr));
  gap: 12px; align-content: start;
}
.vd-card { cursor: pointer; display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.vd-thumb {
  position: relative; width: 100%; aspect-ratio: 16/9;
  border-radius: 10px; overflow: hidden; background: #141b29;
  border: 1px solid rgba(255,255,255,0.07);
  box-shadow: 0 4px 14px rgba(0,0,0,0.45);
}
.vd-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .2s; }
.vd-card:hover .vd-thumb img { transform: scale(1.05); }
.vd-dur {
  position: absolute; right: 6px; bottom: 6px;
  background: rgba(5,7,12,0.85); color: #fff;
  font-size: 10px; font-weight: 700; padding: 1px 6px; border-radius: 4px;
}
.vd-hov {
  position: absolute; inset: 0; background: rgba(5,7,12,0.68);
  backdrop-filter: blur(2px);
  display: flex; align-items: center; justify-content: center; gap: 5px;
  opacity: 0; transition: opacity .15s;
}
.vd-card:hover .vd-hov { opacity: 1; }
.vd-hov button { border: none; border-radius: 6px; padding: 5px 8px; font-size: 10px; font-weight: 800; cursor: pointer; }
.vd-ha { background: #38bdf8; color: #051018; }
.vd-hb { background: #ff8a00; color: #180d00; }
.vd-hq { background: rgba(255,255,255,0.16); color: #fff; }
.vd-cinfo { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.vd-art {
  font-size: 11px; font-weight: 700; color: #ff8a00;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.vd-crow { display: flex; justify-content: space-between; gap: 4px; align-items: center; min-width: 0; }
.vd-ctit {
  font-size: 11px; color: #dbe2f0;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.vd-fav { background: transparent; border: none; color: #555e72; cursor: pointer; font-size: 12px; }
.vd-fav.on { color: #ff2d55; }

.vd-toast {
  position: fixed; bottom: 18px; right: 18px;
  background: rgba(18,24,38,0.95); color: #fff;
  border: 1px solid rgba(255,122,26,0.6);
  padding: 8px 14px; border-radius: 10px; font-size: 12px; font-weight: 600;
  z-index: 1200; box-shadow: 0 8px 24px rgba(0,0,0,0.5);
}

/* Modals */
.vd-modal-back {
  position: fixed; inset: 0; background: rgba(3,5,9,0.75);
  backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; z-index: 1100;
}
.vd-modal {
  width: 450px; max-width: 92vw; max-height: 82vh; overflow-y: auto;
  background: #111623; border: 1px solid rgba(255,255,255,0.1);
  border-radius: 14px; padding: 16px 18px;
  box-shadow: 0 24px 64px rgba(0,0,0,0.75);
}
.vd-modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
.vd-modal-head h3 { font-size: 14px; font-weight: 800; color: #ff8a00; margin: 0; }
.vd-modal-x { background: transparent; border: none; color: #9aa3b5; font-size: 16px; cursor: pointer; }
.vd-modal-body { font-size: 12px; color: #d2d8e6; line-height: 1.55; }
.vd-modal-body h4 {
  font-size: 11px; font-weight: 800; color: #ff9d3b;
  margin: 12px 0 6px; letter-spacing: 0.4px; text-transform: uppercase;
}
.vd-modal-body ol, .vd-modal-body ul { margin: 0 0 8px 18px; padding: 0; }
.vd-modal-body li { margin-bottom: 4px; }
.vd-set-row {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.06);
}
.vd-set-row span { font-size: 12px; color: #d2d8e6; }
.vd-set-row input[type="range"] { flex: 1; max-width: 150px; accent-color: #ff7a1a; }
.vd-set-row input[type="checkbox"] { accent-color: #ff7a1a; width: 15px; height: 15px; }
.vd-set-row b { color: #ff8a00; font-size: 11px; min-width: 36px; text-align: right; }
.vd-set-note { font-size: 10.5px; color: #8893ab; margin-top: 10px; }
.vd-keys { width: 100%; border-collapse: collapse; }
.vd-keys td { padding: 5px 6px; border-bottom: 1px solid rgba(255,255,255,0.06); font-size: 11.5px; }
.vd-keys td:first-child { color: #ff9d3b; font-weight: 700; white-space: nowrap; width: 120px; }
.vd-kbd {
  display: inline-block; background: #1b2233; border: 1px solid #2d374e;
  border-radius: 4px; padding: 1px 6px; font-size: 10.5px; font-weight: 700; color: #eef1f7;
}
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

function fmtClock(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function Knob({ label, value, min, max, onChange, color = "#ff8a00", size = 32 }: {
  label: string; value: number; min: number; max: number;
  onChange: (v: number) => void; color?: string; size?: number;
}) {
  const drag = useRef<{ y: number; v: number } | null>(null);
  const norm = Math.max(0, Math.min(1, (value - min) / (max - min || 1)));
  const angle = -135 + norm * 270;
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, v: value };
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const dy = drag.current.y - e.clientY;
    const range = max - min;
    const next = drag.current.v + (dy / 110) * range;
    onChange(Math.max(min, Math.min(max, Math.round(next * 100) / 100)));
  };
  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    drag.current = null;
    try { (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId); } catch {}
  };
  return (
    <div className="vd-knob-wrap">
      <div className="vd-knob" style={{ width: size, height: size }}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        title={`${label}: ${value}`}>
        <div className="vd-knob-ring" style={{
          background: `conic-gradient(from 225deg, ${color} 0deg, ${color} ${norm * 270}deg, rgba(255,255,255,0.12) ${norm * 270}deg, rgba(255,255,255,0.12) 360deg)`
        }} />
        <div className="vd-knob-body">
          <div className="vd-knob-ind" style={{ transform: `rotate(${angle}deg)` }} />
        </div>
      </div>
      <span className="vd-knob-lbl">{label}</span>
    </div>
  );
}

function XYPad({ x, y, onChange }: { x: number; y: number; onChange: (x: number, y: number) => void; }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const active = useRef(false);
  const setFromEvent = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const ny = Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height));
    onChange(Math.round(nx * 100), Math.round(ny * 100));
  };
  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    active.current = true; setFromEvent(e);
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => { if (active.current) setFromEvent(e); };
  const up = (e: React.PointerEvent<HTMLDivElement>) => {
    active.current = false;
    try { (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId); } catch {}
  };
  const topPct = `${(1 - y / 100) * 100}%`;
  return (
    <div>
      <div className="vd-xy-labels"><span>FLANGER</span><span>REVERB</span></div>
      <div className="vd-xy" ref={ref} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div className="vd-xy-grid" />
        <div className="vd-xy-line-v" style={{ left: `${x}%` }} />
        <div className="vd-xy-line-h" style={{ top: topPct }} />
        <div className="vd-xy-dot" style={{ left: `${x}%`, top: topPct }} />
      </div>
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="vd-modal-back" onClick={onClose}>
      <div className="vd-modal" onClick={(e) => e.stopPropagation()}>
        <div className="vd-modal-head">
          <h3>{title}</h3>
          <button className="vd-modal-x" onClick={onClose}>✕</button>
        </div>
        <div className="vd-modal-body">{children}</div>
      </div>
    </div>
  );
}

function FxColumn({ deck, accent, onXY, onFx }: {
  deck: DeckState; accent: string; onXY: (x: number, y: number) => void;
  onFx: (k: FxKey, v: number) => void;
}) {
  const [sel, setSel] = useState<FxKey>("flanger");
  const fxList: { k: FxKey; label: string }[] = [
    { k: "flanger", label: "FLNG" },
    { k: "echo", label: "ECHO" },
    { k: "reverb", label: "REV" },
    { k: "delay", label: "DLY" },
  ];
  const selVal = deck[sel];
  const clickTab = (k: FxKey) => {
    setSel(k);
    if (deck[k] === 0) onFx(k, 50);
  };
  return (
    <aside className="vd-fxcol">
      <div className="vd-fx-head">FX</div>
      <XYPad x={deck.flanger} y={deck.reverb} onChange={onXY} />
      <div className="vd-fx-tabs">
        {fxList.map(({ k, label }) => {
          const on = deck[k] > 0;
          return (
            <button key={k} className={`vd-fx-tab ${on ? "on" : ""}`}
              style={on ? { background: `linear-gradient(135deg, ${accent}, #ff5e00)` } : undefined}
              onClick={() => clickTab(k)} title={`${k} ${on ? "ON" : "OFF"}`}>
              {label}
            </button>
          );
        })}
      </div>
      <div className="vd-fx-mix">
        <div className="lbl"><span>MIX · {sel.toUpperCase()}</span><b>{selVal}</b></div>
        <input type="range" min={0} max={100} value={selVal}
          onChange={(e) => onFx(sel, Number(e.target.value))}
          style={{ accentColor: accent }} />
      </div>
    </aside>
  );
}

function Deck({ deckKey, deck, onTogglePlay, onSeek, onSpeed, onLoop, onHotCue, onXY, onFx, onSync, accent, volume, onApi }: {
  deckKey: "A" | "B"; deck: DeckState; accent: string; volume: number;
  onTogglePlay: (f?: boolean) => void; onSeek: (t: number, commit: boolean, d?: number) => void;
  onSpeed: (s: number) => void; onLoop: (l: number) => void;
  onHotCue: (n: number) => void; onXY: (x: number, y: number) => void;
  onFx: (k: FxKey, v: number) => void; onSync: () => void;
  onApi: (key: string, api: YTPlayer) => void;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const wantPlay = useRef(false);
  const volRef = useRef(volume);
  const [ready, setReady] = useState(false);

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
            onReady: (e: any) => {
              setReady(true);
              try { e.target.setVolume(volRef.current); } catch {}
              if (wantPlay.current || deck.isPlaying) e.target.playVideo();
            },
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
    volRef.current = volume;
    try { playerRef.current?.setVolume?.(volume); } catch {}
  }, [volume, ready]);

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

  const prog = deck.duration > 0 ? Math.min(100, (deck.currentTime / deck.duration) * 100) : 0;
  const fmt = (s: number) => { const x = Math.max(0, Math.floor(s || 0)); return `${Math.floor(x / 60)}:${String(x % 60).padStart(2, "0")}`; };

  const tempoControl = (
    <div className="vd-tempo" title="Tempo / Speed">
      <span>TEMPO</span>
      <input type="range" min={0.5} max={2} step={0.01} value={deck.speed}
        onChange={(e) => onSpeed(Number(e.target.value))} style={{ accentColor: accent }} />
      <b>{deck.speed.toFixed(2)}x</b>
    </div>
  );

  return (
    <div className="vd-deck">
      <div className="vd-dhead">
        <span className="vd-badge" style={{ background: accent }}>{deckKey}</span>
        <span className="vd-dtitle">
          {deck.track ? `${deck.track.title} — ${deck.track.artist}` : `Deck ${deckKey} — empty`}
        </span>
        <div className="vd-dmeta">
          <span className="vd-pill bpm">{deck.bpm} BPM</span>
          <span className="vd-pill">{fmt(deck.currentTime)} / {fmt(deck.duration || 0)}</span>
        </div>
      </div>

      <div className={`vd-dbody ${deckKey === "B" ? "rev" : ""}`}>
        <FxColumn deck={deck} accent={accent} onXY={onXY} onFx={onFx} />

        <div className="vd-stage">
          {!deck.track && (
            <div className="vd-idle">
              <div className="vd-platter-wrap">
                <div className="vd-platter" style={{ boxShadow: `0 0 42px ${accent}55, inset 0 0 18px rgba(0,0,0,0.9)` }} />
                <div className="vd-tonearm" />
              </div>
              <div className="vd-idle-cap">Drag FX pad · Load a track below</div>
            </div>
          )}
          <div ref={mountRef} className="vd-yt" style={{ opacity: deck.track ? 1 : 0 }} />
          {deck.track && (
            <>
              <div className="vd-icons"><button className="vd-ovb">CC</button><button className="vd-ovb">⚙</button></div>
              <button className="vd-play" onClick={() => onTogglePlay()}>{deck.isPlaying ? "❚❚" : "▶"}</button>
              <div className="vd-ovbot">
                <span className="vd-time">{fmt(deck.currentTime)} / {fmt(deck.duration || 199)}</span>
                <div className="vd-prog" onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  onSeek(((e.clientX - r.left) / r.width) * (deck.duration || 199), true);
                }}>
                  <div style={{ width: `${prog}%` }} />
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="vd-strip">
        {deckKey === "A" && tempoControl}
        {deckKey === "A" && <div className="vd-sep" />}

        <button className="vd-pad" onClick={() => { onSeek(0, true); onTogglePlay(true); }}>CUE</button>
        <button className="vd-pad big on" style={{ background: accent }} onClick={() => onTogglePlay()}>
          {deck.isPlaying ? "❚❚" : "▶"}
        </button>
        <button className="vd-pad" onClick={onSync}>SYNC</button>

        <div className="vd-sep" />
        <span className="vd-lbl">LOOP</span>
        {[1, 2, 4, 8, 16].map((l) => (
          <button key={l} className={`vd-pad ${deck.loop === l ? "on" : ""}`}
            style={deck.loop === l ? { background: accent } : undefined}
            onClick={() => onLoop(l)}>{l}</button>
        ))}

        <div className="vd-sep" />
        <span className="vd-lbl">HOT</span>
        {[1, 2, 3, 4].map((n) => (
          <button key={n} className="vd-pad" onClick={() => onHotCue(n)}>{n}</button>
        ))}

        {deckKey === "B" && <div className="vd-sep" />}
        {deckKey === "B" && tempoControl}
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
  const [masterVol, setMasterVol] = useState(90);
  const [shortcuts, setShortcuts] = useState(true);
  const [normalize, setNormalize] = useState(true);
  const [helpOpen, setHelpOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [isFs, setIsFs] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);

  const showToast = (m: string) => { setToast(m); window.setTimeout(() => setToast((t) => (t === m ? "" : t)), 2200); };

  const blank = (bpm: number): DeckState => ({
    track: null, isPlaying: false, currentTime: 0, duration: 0, bpm,
    speed: 1, loop: 4, flanger: 0, reverb: 0, echo: 0, delay: 0,
    low: 0, mid: 0, high: 0, filter: 100, gain: 100, level: 100,
  });
  const [deckA, setDeckA] = useState<DeckState>(() => ({ ...blank(102), flanger: 25 }));
  const [deckB, setDeckB] = useState<DeckState>(() => ({ ...blank(98), flanger: 40 }));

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

  const hotCue = (deck: "A" | "B", n: number) => {
    const cur = deck === "A" ? deckA : deckB;
    const setter = deck === "A" ? setDeckA : setDeckB;
    const d = cur.duration || 199;
    const target = Math.max(0, ((n - 1) / 4) * d);
    setter((x) => ({ ...x, currentTime: target }));
    apiRef.current[deck]?.seek?.(target);
    showToast(`Deck ${deck} → Hot Cue ${n}`);
  };

  useEffect(() => {
    const onFs = () => setIsFs(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);
  const toggleFs = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => showToast("Fullscreen blocked by browser"));
  };

  const recRef = useRef<{ recorder: MediaRecorder | null; stream: MediaStream | null; timer: number | null; mode: "real" | "sim" | "idle" }>({ recorder: null, stream: null, timer: null, mode: "idle" });
  const stopTimer = () => { if (recRef.current.timer) { window.clearInterval(recRef.current.timer); recRef.current.timer = null; } };
  const startSim = (msg: string) => {
    recRef.current.mode = "sim";
    setIsRecording(true); setRecSeconds(0); stopTimer();
    recRef.current.timer = window.setInterval(() => setRecSeconds((s) => s + 1), 1000);
    showToast(msg);
  };
  const stopRecording = () => {
    stopTimer();
    const r = recRef.current; const wasReal = r.mode === "real"; r.mode = "idle";
    if (wasReal && r.recorder && r.recorder.state !== "inactive") { try { r.recorder.stop(); } catch {} }
    r.stream?.getTracks().forEach((t) => t.stop());
    r.stream = null; r.recorder = null;
    setIsRecording(false); setRecSeconds(0);
  };
  const toggleRecord = async () => {
    if (isRecording) { stopRecording(); return; }
    try {
      if (!navigator.mediaDevices?.getDisplayMedia) throw new Error("unsupported");
      const stream = await (navigator.mediaDevices as any).getDisplayMedia({ video: true, audio: true });
      const audioTracks: MediaStreamTrack[] = stream.getAudioTracks();
      if (!audioTracks.length) { stream.getTracks().forEach((t: MediaStreamTrack) => t.stop()); throw new Error("no-audio"); }
      const audioOnly = new MediaStream(audioTracks);
      stream.getVideoTracks().forEach((t: MediaStreamTrack) => t.stop());
      const chunks: Blob[] = [];
      const mr = new MediaRecorder(audioOnly);
      mr.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
      mr.onstop = () => {
        try {
          const blob = new Blob(chunks, { type: mr.mimeType || "audio/webm" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url; a.download = `vibedj-rec-${Date.now()}.webm`;
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 5000);
          showToast("Recording saved (.webm)");
        } catch { showToast("Recording finished"); }
        audioOnly.getTracks().forEach((t) => t.stop());
      };
      audioTracks[0].addEventListener("ended", () => { if (recRef.current.mode === "real") stopRecording(); });
      recRef.current = { recorder: mr, stream: audioOnly, timer: null, mode: "real" };
      mr.start(1000);
      setIsRecording(true); setRecSeconds(0); stopTimer();
      recRef.current.timer = window.setInterval(() => setRecSeconds((s) => s + 1), 1000);
      showToast("Recording tab audio...");
    } catch {
      startSim("Simulated recording (tab audio not shared)");
    }
  };

  const wA = Math.cos((crossfader / 100) * Math.PI / 2);
  const wB = Math.sin((crossfader / 100) * Math.PI / 2);
  const volA = Math.round(masterVol * wA * (deckA.level / 100));
  const volB = Math.round(masterVol * wB * (deckB.level / 100));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "Escape") { setHelpOpen(false); setSettingsOpen(false); return; }
      if (helpOpen || settingsOpen) return;
      if (!shortcuts) return;
      if (e.code === "Space") { e.preventDefault(); if (e.shiftKey) toggle("B"); else toggle("A"); }
      else if (e.key === "r" || e.key === "R") { e.preventDefault(); toggleRecord(); }
      else if (e.key === "f" || e.key === "F") { e.preventDefault(); toggleFs(); }
      else if (e.key === "?") { setHelpOpen(true); }
      else if (e.key === "ArrowLeft") { setCrossfader((v) => Math.max(0, v - 5)); }
      else if (e.key === "ArrowRight") { setCrossfader((v) => Math.min(100, v + 5)); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckA.isPlaying, deckB.isPlaying, isRecording, helpOpen, settingsOpen, shortcuts]);

  const waveRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = waveRef.current; if (!c) return;
    const ctx = c.getContext("2d")!; let raf = 0; let tick = 0;
    const draw = () => {
      tick++;
      const w = (c.width = c.clientWidth * 2); const h = (c.height = c.clientHeight * 2);
      ctx.fillStyle = "#06080d"; ctx.fillRect(0, 0, w, h);
      const bars = 180; const bw = w / bars; const mid = h / 2;
      const aA = deckA.isPlaying ? 1 : 0.35; const aB = deckB.isPlaying ? 1 : 0.35;
      ctx.fillStyle = "#ff2d55";
      for (let i = 0; i < bars; i++) {
        const x = i * bw;
        const wave = Math.abs(Math.sin(i * 0.23 + tick * 0.12 * (deckA.isPlaying ? 2.4 : 0.4))) * Math.abs(Math.cos(i * 0.07 + tick * 0.04));
        const amp = (6 + wave * 40) * aA;
        ctx.fillRect(x + 1, mid - 2 - amp, Math.max(2, bw - 2.2), amp);
      }
      ctx.fillStyle = "#ff8a00";
      for (let i = 0; i < bars; i++) {
        const x = i * bw;
        const wave = Math.abs(Math.cos(i * 0.21 + tick * 0.11 * (deckB.isPlaying ? 2.3 : 0.4))) * Math.abs(Math.sin(i * 0.06 + tick * 0.05));
        const amp = (6 + wave * 40) * aB;
        ctx.fillRect(x + 1, mid + 2, Math.max(2, bw - 2.2), amp);
      }
      ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.fillRect(w * 0.5 - 1.5, 0, 3, h);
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
        <div className="vd-hcenter">
          <button className={`vd-rec ${isRecording ? "on" : ""}`} onClick={toggleRecord} title="Record master (R)">
            <span style={{ color: isRecording ? "#fff" : "#ff2d55" }}>●</span> {isRecording ? `REC ${fmtClock(recSeconds)}` : "REC"}
          </button>
          <button className="vd-ib" title="Settings" onClick={() => setSettingsOpen(true)}>⚙</button>
          <button className="vd-ib" title="Fullscreen (F)" onClick={toggleFs}>{isFs ? "🗗" : "⛶"}</button>
        </div>
        <div className="vd-hr">
          <button className="vd-ib" title="Help & Shortcuts (?)" onClick={() => setHelpOpen(true)}>?</button>
        </div>
      </header>

      <div className="vd-wave"><canvas ref={waveRef} /></div>

      <main className="vd-mid">
        <Deck deckKey="A" deck={deckA} accent="#38bdf8" volume={volA} onApi={onApi}
          onTogglePlay={(f) => toggle("A", f)}
          onSeek={(t, _c, d) => setDeckA((x) => ({ ...x, currentTime: t, duration: d || x.duration || 199 }))}
          onSpeed={(s) => setDeckA((x) => ({ ...x, speed: s }))}
          onLoop={(l) => setDeckA((x) => ({ ...x, loop: l }))}
          onHotCue={(n) => hotCue("A", n)}
          onXY={(x, y) => setDeckA((d) => ({ ...d, flanger: x, reverb: y }))}
          onFx={(k, v) => setDeckA((d) => ({ ...d, [k]: v }))}
          onSync={() => sync("A")} />

        <section className="vd-mix">
          <h4>Mixer</h4>
          <div className="vd-mix-mid">
            <div className="vd-eq-col">
              <Knob label="Hi" value={deckA.high} min={-12} max={12} color="#38bdf8" size={32} onChange={(v) => setDeckA((d) => ({ ...d, high: v }))} />
              <Knob label="Mid" value={deckA.mid} min={-12} max={12} color="#38bdf8" size={32} onChange={(v) => setDeckA((d) => ({ ...d, mid: v }))} />
              <Knob label="Lo" value={deckA.low} min={-12} max={12} color="#ff2d55" size={32} onChange={(v) => setDeckA((d) => ({ ...d, low: v }))} />
              <Knob label="Filter" value={deckA.filter} min={0} max={100} color="#ff8a00" size={32} onChange={(v) => setDeckA((d) => ({ ...d, filter: v }))} />
            </div>

            <div className="vd-fadcol">
              <div className="vd-fad">
                <div className="vd-fad-slider">
                  <input type="range" min={0} max={100} value={deckA.level}
                    onChange={(e) => setDeckA((d) => ({ ...d, level: Number(e.target.value) }))}
                    style={{ accentColor: "#38bdf8" }} />
                </div>
                <span>A</span>
              </div>
              <div className="vd-fad">
                <div className="vd-fad-slider">
                  <input type="range" min={0} max={100} value={deckB.level}
                    onChange={(e) => setDeckB((d) => ({ ...d, level: Number(e.target.value) }))}
                    style={{ accentColor: "#ff8a00" }} />
                </div>
                <span>B</span>
              </div>
            </div>

            <div className="vd-eq-col">
              <Knob label="Hi" value={deckB.high} min={-12} max={12} color="#ff8a00" size={32} onChange={(v) => setDeckB((d) => ({ ...d, high: v }))} />
              <Knob label="Mid" value={deckB.mid} min={-12} max={12} color="#ff8a00" size={32} onChange={(v) => setDeckB((d) => ({ ...d, mid: v }))} />
              <Knob label="Lo" value={deckB.low} min={-12} max={12} color="#ff2d55" size={32} onChange={(v) => setDeckB((d) => ({ ...d, low: v }))} />
              <Knob label="Filter" value={deckB.filter} min={0} max={100} color="#ff8a00" size={32} onChange={(v) => setDeckB((d) => ({ ...d, filter: v }))} />
            </div>
          </div>

          <div className="vd-cross">
            <div className="vd-cross-labels"><span>A</span><span>CROSSFADER</span><span>B</span></div>
            <input type="range" min={0} max={100} value={crossfader} onChange={(e) => setCrossfader(Number(e.target.value))} />
          </div>
        </section>

        <Deck deckKey="B" deck={deckB} accent="#ff8a00" volume={volB} onApi={onApi}
          onTogglePlay={(f) => toggle("B", f)}
          onSeek={(t, _c, d) => setDeckB((x) => ({ ...x, currentTime: t, duration: d || x.duration || 199 }))}
          onSpeed={(s) => setDeckB((x) => ({ ...x, speed: s }))}
          onLoop={(l) => setDeckB((x) => ({ ...x, loop: l }))}
          onHotCue={(n) => hotCue("B", n)}
          onXY={(x, y) => setDeckB((d) => ({ ...d, flanger: x, reverb: y }))}
          onFx={(k, v) => setDeckB((d) => ({ ...d, [k]: v }))}
          onSync={() => sync("B")} />
      </main>

      <section className="vd-lib">
        <aside className="vd-rail">
          <button className={`vd-rbtn ${tab === "fav" ? "on" : ""}`} title="Favorites" onClick={() => setTab("fav")}>★</button>
          <button className={`vd-rbtn ${tab === "yt" ? "on" : ""}`} title="YouTube" onClick={() => setTab("yt")}>▶</button>
          <button className={`vd-rbtn ${tab === "queue" ? "on" : ""}`} title="Queue" onClick={() => setTab("queue")}>☰</button>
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
                  <div key={i} style={{ padding: 8, background: "#121826", borderRadius: 8, marginBottom: 6, display: "flex", justifyContent: "space-between", fontSize: 12, cursor: "pointer", border: "1px solid rgba(255,255,255,0.06)" }} onClick={() => loadTrack("A", t, true)}>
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

      {helpOpen && (
        <Modal title="Help & Shortcuts" onClose={() => setHelpOpen(false)}>
          <h4>Quick Start</h4>
          <ol>
            <li>Click any thumbnail to load and play instantly on Deck A (hover for Play A / Play B / + Queue).</li>
            <li>Each deck has its own <b>FX column</b> on the outer flank: drag the FLANGER / REVERB cross, or tap FLNG / ECHO / REV / DLY tabs and the MIX slider.</li>
            <li>Idle decks show the spinning platter next to the FX pad.</li>
            <li><b>Tempo</b> slider sits at the outer end of each bottom strip (left of Deck A, right of Deck B).</li>
            <li>Center mixer has 4 knobs per deck (Hi / Mid / Lo / Filter), A/B faders, and CROSSFADER.</li>
            <li>Bottom strip: CUE, play/pause, SYNC, LOOP 1–16, HOT cues 1–4.</li>
          </ol>
          <h4>Keyboard Shortcuts</h4>
          <table className="vd-keys">
            <tbody>
              <tr><td><span className="vd-kbd">Space</span></td><td>Play / Pause Deck A</td></tr>
              <tr><td><span className="vd-kbd">Shift</span> + <span className="vd-kbd">Space</span></td><td>Play / Pause Deck B</td></tr>
              <tr><td><span className="vd-kbd">R</span></td><td>Start / Stop recording</td></tr>
              <tr><td><span className="vd-kbd">F</span></td><td>Toggle fullscreen</td></tr>
              <tr><td><span className="vd-kbd">←</span> / <span className="vd-kbd">→</span></td><td>Move crossfader left / right</td></tr>
              <tr><td><span className="vd-kbd">?</span></td><td>Open this Help</td></tr>
              <tr><td><span className="vd-kbd">Esc</span></td><td>Close dialogs</td></tr>
            </tbody>
          </table>
        </Modal>
      )}

      {settingsOpen && (
        <Modal title="Settings" onClose={() => setSettingsOpen(false)}>
          <div className="vd-set-row">
            <span>Master Volume</span>
            <input type="range" min={0} max={100} value={masterVol} onChange={(e) => setMasterVol(Number(e.target.value))} />
            <b>{masterVol}%</b>
          </div>
          <div className="vd-set-row">
            <span>AutoMix</span>
            <input type="checkbox" checked={autoMix} onChange={(e) => setAutoMix(e.target.checked)} />
          </div>
          <div className="vd-set-row">
            <span>Keyboard shortcuts</span>
            <input type="checkbox" checked={shortcuts} onChange={(e) => setShortcuts(e.target.checked)} />
          </div>
          <div className="vd-set-row">
            <span>Normalize audio</span>
            <input type="checkbox" checked={normalize} onChange={(e) => setNormalize(e.target.checked)} />
          </div>
          <p className="vd-set-note">Streamed YouTube playback volume responds to Master Volume, crossfader, and per-deck A/B faders. EQ/FX knobs and pads are performance controls.</p>
        </Modal>
      )}

      {toast && <div className="vd-toast">{toast}</div>}
    </div>
  );
}
