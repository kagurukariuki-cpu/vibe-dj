import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";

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
type WidgetType =
  | "logo" | "recordBtn" | "settingsBtn" | "fullscreenBtn" | "helpBtn"
  | "waveform"
  | "deckHeaderA" | "fxPadA" | "fxTabsA" | "fxMixA" | "stageA" | "playCueA" | "loopA" | "hotCueA" | "tempoA"
  | "deckHeaderB" | "fxPadB" | "fxTabsB" | "fxMixB" | "stageB" | "playCueB" | "loopB" | "hotCueB" | "tempoB"
  | "eqA" | "eqB" | "faderA" | "faderB" | "crossfader" | "masterVol"
  | "libRail" | "libHistory" | "libSearch" | "libGrid";
type WidgetInstance = { type: WidgetType; x: number; y: number; w: number; h: number };
declare global { interface Window { YT?: any; onYouTubeIframeAPIReady?: () => void; } }

const GRID_COLS = 24;
const GRID_ROWS = 24;
const GRID_GAP = 4;
const LS_KEY = "vibedj_widgets_v1";

const WIDGET_INFO: Record<WidgetType, { label: string; category: string; defaultW: number; defaultH: number }> = {
  logo:          { label: "Logo",                category: "Header",  defaultW: 4,  defaultH: 2 },
  recordBtn:     { label: "Record",              category: "Header",  defaultW: 3,  defaultH: 2 },
  settingsBtn:   { label: "Settings",            category: "Header",  defaultW: 1,  defaultH: 2 },
  fullscreenBtn: { label: "Fullscreen",          category: "Header",  defaultW: 1,  defaultH: 2 },
  helpBtn:       { label: "Help",                category: "Header",  defaultW: 1,  defaultH: 2 },
  waveform:      { label: "Waveform",            category: "Top",     defaultW: 24, defaultH: 2 },
  deckHeaderA:   { label: "Deck A Header",       category: "Deck A",  defaultW: 9,  defaultH: 1 },
  fxPadA:        { label: "FX Pad A",            category: "Deck A",  defaultW: 2,  defaultH: 3 },
  fxTabsA:       { label: "FX Tabs A",           category: "Deck A",  defaultW: 2,  defaultH: 3 },
  fxMixA:        { label: "FX Mix A",            category: "Deck A",  defaultW: 2,  defaultH: 2 },
  stageA:        { label: "Stage A",             category: "Deck A",  defaultW: 7,  defaultH: 9 },
  playCueA:      { label: "CUE / Play / SYNC A", category: "Deck A",  defaultW: 9,  defaultH: 1 },
  loopA:         { label: "Loop A",              category: "Deck A",  defaultW: 5,  defaultH: 1 },
  hotCueA:       { label: "Hot Cue A",           category: "Deck A",  defaultW: 4,  defaultH: 1 },
  tempoA:        { label: "Tempo A",             category: "Deck A",  defaultW: 9,  defaultH: 1 },
  deckHeaderB:   { label: "Deck B Header",       category: "Deck B",  defaultW: 9,  defaultH: 1 },
  fxPadB:        { label: "FX Pad B",            category: "Deck B",  defaultW: 2,  defaultH: 3 },
  fxTabsB:       { label: "FX Tabs B",           category: "Deck B",  defaultW: 2,  defaultH: 3 },
  fxMixB:        { label: "FX Mix B",            category: "Deck B",  defaultW: 2,  defaultH: 2 },
  stageB:        { label: "Stage B",             category: "Deck B",  defaultW: 7,  defaultH: 9 },
  playCueB:      { label: "CUE / Play / SYNC B", category: "Deck B",  defaultW: 9,  defaultH: 1 },
  loopB:         { label: "Loop B",              category: "Deck B",  defaultW: 5,  defaultH: 1 },
  hotCueB:       { label: "Hot Cue B",           category: "Deck B",  defaultW: 4,  defaultH: 1 },
  tempoB:        { label: "Tempo B",             category: "Deck B",  defaultW: 9,  defaultH: 1 },
  eqA:           { label: "EQ Knobs A",          category: "Mixer",   defaultW: 2,  defaultH: 8 },
  eqB:           { label: "EQ Knobs B",          category: "Mixer",   defaultW: 2,  defaultH: 8 },
  faderA:        { label: "Fader A",             category: "Mixer",   defaultW: 1,  defaultH: 8 },
  faderB:        { label: "Fader B",             category: "Mixer",   defaultW: 1,  defaultH: 8 },
  crossfader:    { label: "Crossfader",          category: "Mixer",   defaultW: 6,  defaultH: 2 },
  masterVol:     { label: "Master Volume",       category: "Mixer",   defaultW: 6,  defaultH: 2 },
  libRail:       { label: "Library Rail",        category: "Library", defaultW: 1,  defaultH: 7 },
  libHistory:    { label: "Search History",      category: "Library", defaultW: 4,  defaultH: 7 },
  libSearch:     { label: "Search + AutoMix",    category: "Library", defaultW: 19, defaultH: 2 },
  libGrid:       { label: "Track Grid",          category: "Library", defaultW: 19, defaultH: 5 },
};

const DEFAULT_WIDGETS: WidgetInstance[] = [
  { type: "logo",          x: 0,  y: 0,  w: 4,  h: 2 },
  { type: "recordBtn",     x: 10, y: 0,  w: 3,  h: 2 },
  { type: "settingsBtn",   x: 13, y: 0,  w: 1,  h: 2 },
  { type: "fullscreenBtn", x: 14, y: 0,  w: 1,  h: 2 },
  { type: "helpBtn",       x: 23, y: 0,  w: 1,  h: 2 },
  { type: "waveform",      x: 0,  y: 2,  w: 24, h: 2 },
  { type: "deckHeaderA",   x: 0,  y: 4,  w: 9,  h: 1 },
  { type: "fxPadA",        x: 0,  y: 5,  w: 2,  h: 3 },
  { type: "fxTabsA",       x: 0,  y: 8,  w: 2,  h: 3 },
  { type: "fxMixA",        x: 0,  y: 11, w: 2,  h: 2 },
  { type: "stageA",        x: 2,  y: 5,  w: 7,  h: 9 },
  { type: "playCueA",      x: 0,  y: 14, w: 9,  h: 1 },
  { type: "loopA",         x: 0,  y: 15, w: 5,  h: 1 },
  { type: "hotCueA",       x: 5,  y: 15, w: 4,  h: 1 },
  { type: "tempoA",        x: 0,  y: 16, w: 9,  h: 1 },
  { type: "eqA",           x: 9,  y: 4,  w: 2,  h: 8 },
  { type: "faderA",        x: 11, y: 4,  w: 1,  h: 8 },
  { type: "faderB",        x: 12, y: 4,  w: 1,  h: 8 },
  { type: "eqB",           x: 13, y: 4,  w: 2,  h: 8 },
  { type: "crossfader",    x: 9,  y: 12, w: 6,  h: 2 },
  { type: "masterVol",     x: 9,  y: 14, w: 6,  h: 2 },
  { type: "deckHeaderB",   x: 15, y: 4,  w: 9,  h: 1 },
  { type: "stageB",        x: 15, y: 5,  w: 7,  h: 9 },
  { type: "fxPadB",        x: 22, y: 5,  w: 2,  h: 3 },
  { type: "fxTabsB",       x: 22, y: 8,  w: 2,  h: 3 },
  { type: "fxMixB",        x: 22, y: 11, w: 2,  h: 2 },
  { type: "playCueB",      x: 15, y: 14, w: 9,  h: 1 },
  { type: "loopB",         x: 15, y: 15, w: 5,  h: 1 },
  { type: "hotCueB",       x: 20, y: 15, w: 4,  h: 1 },
  { type: "tempoB",        x: 15, y: 16, w: 9,  h: 1 },
  { type: "libRail",       x: 0,  y: 17, w: 1,  h: 7 },
  { type: "libHistory",    x: 1,  y: 17, w: 4,  h: 7 },
  { type: "libSearch",     x: 5,  y: 17, w: 19, h: 2 },
  { type: "libGrid",       x: 5,  y: 19, w: 19, h: 5 },
];

function overlaps(a: {x:number;y:number;w:number;h:number}, b: {x:number;y:number;w:number;h:number}): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}
function findFreeSpot(placed: WidgetInstance[], w: number, h: number): { x: number; y: number } | null {
  for (let y = 0; y <= GRID_ROWS - h; y++) {
    for (let x = 0; x <= GRID_COLS - w; x++) {
      const cand = { x, y, w, h };
      if (!placed.some((p) => overlaps(cand, p))) return { x, y };
    }
  }
  return null;
}
function loadWidgets(): WidgetInstance[] {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return DEFAULT_WIDGETS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {}
  return DEFAULT_WIDGETS;
}

const CSS = `
.vd-root { position: fixed; inset: 0; width: 100vw; height: 100vh; background: radial-gradient(120% 90% at 50% 0%, #131a2a 0%, #07090e 62%); color: #eef1f7; font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif; overflow: hidden; user-select: none; text-align: left; }
.vd-root * { box-sizing: border-box; }
.vd-canvas { position: absolute; inset: 0; display: grid; grid-template-columns: repeat(${GRID_COLS}, 1fr); grid-template-rows: repeat(${GRID_ROWS}, 1fr); gap: ${GRID_GAP}px; padding: ${GRID_GAP}px; }
.vd-widget { position: relative; min-width: 0; min-height: 0; border-radius: 10px; overflow: hidden; }
.vd-widget-inner { position: absolute; inset: 0; overflow: hidden; border-radius: 10px; }
.vd-widget-blocker { position: absolute; inset: 0; z-index: 40; }
.vd-widget-bar { position: absolute; top: 0; left: 0; right: 0; height: 20px; background: rgba(255,122,26,0.55); backdrop-filter: blur(6px); cursor: grab; display: flex; align-items: center; justify-content: space-between; padding: 0 6px; font-size: 9px; font-weight: 800; color: #fff; z-index: 50; border-radius: 10px 10px 0 0; }
.vd-widget-bar:active { cursor: grabbing; }
.vd-widget-del { background: rgba(255,45,85,0.85); color: #fff; border: none; border-radius: 4px; width: 16px; height: 16px; font-size: 10px; font-weight: 800; cursor: pointer; padding: 0; line-height: 1; }
.vd-widget-resize { position: absolute; bottom: 0; right: 0; width: 22px; height: 22px; background: rgba(255,122,26,0.65); cursor: nwse-resize; z-index: 50; clip-path: polygon(100% 0, 100% 100%, 0 100%); border-radius: 0 0 10px 0; }
.vd-widget.overlap { outline: 2px solid #ff2d55; outline-offset: -2px; }
.vd-widget:not(.editing) { outline: 1px solid rgba(255,255,255,0.05); }
.vd-grid-overlay { position: fixed; inset: ${GRID_GAP}px; pointer-events: none; z-index: 30; background-image: linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px); background-size: ${100 / GRID_COLS}% ${100 / GRID_ROWS}%; }

.vd-toolbar { position: fixed; top: 8px; right: 8px; z-index: 100; display: flex; gap: 5px; background: rgba(13,17,26,0.94); backdrop-filter: blur(10px); border: 1px solid rgba(255,255,255,0.1); border-radius: 10px; padding: 5px; box-shadow: 0 8px 24px rgba(0,0,0,0.5); }
.vd-toolbar button { background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.09); color: #c7d0e0; border-radius: 7px; padding: 4px 10px; font-size: 11px; font-weight: 700; cursor: pointer; }
.vd-toolbar button:hover { background: rgba(255,122,26,0.2); color: #fff; }
.vd-toolbar button.on { background: linear-gradient(135deg, #ff7a1a, #ff5e00); color: #fff; }

/* Palette */
.vd-palette { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; margin-top: 4px; }
.vd-pal-btn { display: flex; align-items: center; gap: 6px; padding: 6px 8px; text-align: left; background: rgba(255,122,26,0.1); border: 1px solid rgba(255,122,26,0.28); border-radius: 6px; color: #fff; font-size: 10.5px; font-weight: 700; cursor: pointer; }
.vd-pal-btn:hover { background: rgba(255,122,26,0.22); border-color: #ff7a1a; }
.vd-pal-btn:disabled { background: rgba(255,255,255,0.03); border-color: rgba(255,255,255,0.06); color: #5b6577; cursor: not-allowed; }
.vd-pal-cat { font-size: 10px; font-weight: 800; color: #ff9d3b; margin: 10px 0 4px; letter-spacing: 0.5px; text-transform: uppercase; }

/* Header widgets */
.vd-logo-widget { height: 100%; display: flex; align-items: center; gap: 8px; padding: 0 10px; background: rgba(13,17,26,0.92); }
.vd-tag { font-size: 10px; color: #7e89a3; }
.vd-rec { background: rgba(255,45,85,0.12); color: #ff4d6d; border: 1px solid rgba(255,45,85,0.35); border-radius: 999px; padding: 4px 12px; font-size: 11px; font-weight: 700; cursor: pointer; display: flex; align-items: center; gap: 6px; justify-content: center; height: 100%; }
.vd-rec:hover { background: rgba(255,45,85,0.22); border-color: #ff4d6d; }
.vd-rec.on { background: #ff2d55; color: #fff; border-color: #ff2d55; animation: vdpulse 1s infinite; }
@keyframes vdpulse { 0%,100% { opacity: 1; } 50% { opacity: .65; } }
.vd-ib { background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.08); color: #b8c2d6; font-size: 14px; cursor: pointer; display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; border-radius: 8px; }
.vd-ib:hover { background: rgba(255,255,255,0.09); color: #fff; border-color: rgba(255,255,255,0.18); }

/* Waveform */
.vd-wave { height: 100%; background: #06080d; }
.vd-wave canvas { width: 100%; height: 100%; display: block; }

/* Deck header */
.vd-dh { height: 100%; display: flex; align-items: center; gap: 8px; padding: 0 10px; background: rgba(15,20,31,0.92); border: 1px solid rgba(255,255,255,0.07); border-radius: 8px; }
.vd-badge { font-size: 10px; font-weight: 900; padding: 2px 7px; border-radius: 5px; color: #07090e; flex-shrink: 0; }
.vd-dt { flex: 1; min-width: 0; font-size: 11.5px; font-weight: 700; color: #eef1f7; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.vd-pill { background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.08); border-radius: 999px; padding: 1px 8px; font-size: 9.5px; font-weight: 800; color: #cbd5e1; font-variant-numeric: tabular-nums; white-space: nowrap; }
.vd-pill.bpm { color: #ff9d3b; }

/* FX pad */
.vd-xy-labels { display: flex; justify-content: space-between; font-size: 7px; font-weight: 800; color: #8893ab; margin-bottom: 2px; letter-spacing: 0.4px; }
.vd-xy { position: relative; width: 100%; height: 100%; min-height: 40px; background: #080b12; border: 1px solid #232c40; border-radius: 6px; overflow: hidden; cursor: crosshair; touch-action: none; }
.vd-xy-grid { position: absolute; inset: 0; background-image: linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px); background-size: 11px 11px; pointer-events: none; }
.vd-xy-h { position: absolute; left: 0; right: 0; height: 1px; background: rgba(255,122,26,0.7); pointer-events: none; }
.vd-xy-v { position: absolute; top: 0; bottom: 0; width: 1px; background: rgba(255,122,26,0.7); pointer-events: none; }
.vd-xy-d { position: absolute; width: 11px; height: 11px; border-radius: 50%; border: 2px solid #ff8a00; background: rgba(255,122,26,0.35); transform: translate(-50%, -50%); pointer-events: none; box-shadow: 0 0 10px rgba(255,122,26,0.95); }
.vd-fx-pad-wrap { height: 100%; display: flex; flex-direction: column; padding: 5px; background: linear-gradient(180deg, #131927 0%, #0c1019 100%); border: 1px solid rgba(255,255,255,0.08); border-radius: 10px; }

/* FX tabs */
.vd-fx-tabs { display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; gap: 3px; height: 100%; padding: 4px; background: linear-gradient(180deg, #131927 0%, #0c1019 100%); border: 1px solid rgba(255,255,255,0.08); border-radius: 10px; }
.vd-fx-tab { background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.09); border-radius: 5px; font-size: 8px; font-weight: 800; color: #aab4c8; cursor: pointer; letter-spacing: 0.3px; }
.vd-fx-tab:hover { color: #fff; border-color: rgba(255,255,255,0.22); }
.vd-fx-tab.on { color: #07090e; border-color: transparent; }

/* FX mix */
.vd-fx-mix { height: 100%; display: flex; flex-direction: column; justify-content: center; gap: 4px; padding: 6px 8px; background: linear-gradient(180deg, #131927 0%, #0c1019 100%); border: 1px solid rgba(255,255,255,0.08); border-radius: 10px; }
.vd-fx-mix .lbl { display: flex; justify-content: space-between; font-size: 7.5px; font-weight: 800; color: #8893ab; letter-spacing: 0.4px; }
.vd-fx-mix .lbl b { color: #ff9d3b; }
.vd-fx-mix input { width: 100%; height: 4px; margin: 0; accent-color: #ff7a1a; cursor: ew-resize; }

/* Stage */
.vd-stage { position: relative; height: 100%; background: #070a10; border-radius: 10px; overflow: hidden; border: 1px solid rgba(255,255,255,0.08); box-shadow: 0 8px 22px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.05); }
.vd-yt { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 1; }
.vd-yt iframe { width: 100% !important; height: 100% !important; border: none; pointer-events: none; }
.vd-idle { position: absolute; inset: 0; z-index: 2; display: flex; align-items: center; justify-content: center; background: radial-gradient(circle at 50% 45%, #172033 0%, #070a10 72%); }
.vd-platter-wrap { position: relative; display: flex; align-items: center; justify-content: center; }
.vd-platter { width: 100px; height: 100px; border-radius: 50%; position: relative; background: repeating-radial-gradient(circle, #202636 0 2px, #0d1119 3px 5px); border: 3px solid rgba(255,255,255,0.16); animation: vdspin 5s linear infinite; }
.vd-platter::after { content: ""; position: absolute; inset: 33%; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #ff9d3b, #ff2d55 75%); box-shadow: 0 0 18px rgba(255,122,26,0.55); }
.vd-tonearm { position: absolute; right: -28px; top: -4px; width: 4px; height: 58px; background: linear-gradient(180deg, #e5e7eb, #6b7280); border-radius: 3px; transform-origin: top center; transform: rotate(24deg); box-shadow: 0 2px 8px rgba(0,0,0,0.6); }
.vd-tonearm::before { content: ""; position: absolute; top: -4px; left: -3px; width: 10px; height: 10px; border-radius: 50%; background: #9ca3af; border: 1px solid #4b5563; }
@keyframes vdspin { to { transform: rotate(360deg); } }
.vd-icons { position: absolute; top: 8px; right: 8px; z-index: 6; display: flex; gap: 5px; }
.vd-ovb { background: rgba(8,12,18,0.78); color: #d5dbe8; border: 1px solid rgba(255,255,255,0.1); border-radius: 7px; width: 24px; height: 24px; font-size: 11px; cursor: pointer; backdrop-filter: blur(6px); }
.vd-play-big { position: absolute; inset: 0; margin: auto; width: 46px; height: 46px; border-radius: 50%; background: rgba(10,14,22,0.82); backdrop-filter: blur(6px); border: 2px solid rgba(255,255,255,0.85); color: #fff; font-size: 16px; cursor: pointer; z-index: 7; display: flex; align-items: center; justify-content: center; }
.vd-play-big:hover { transform: scale(1.07); background: #ff7a1a; border-color: #ff7a1a; color: #07090e; }
.vd-ovbot { position: absolute; left: 8px; right: 8px; bottom: 8px; z-index: 6; background: rgba(8,12,18,0.84); backdrop-filter: blur(8px); border: 1px solid rgba(255,255,255,0.07); padding: 4px 8px; border-radius: 8px; display: flex; align-items: center; gap: 8px; }
.vd-time { font-size: 9.5px; font-variant-numeric: tabular-nums; color: #d5dbe8; white-space: nowrap; font-weight: 600; }
.vd-prog { flex: 1; height: 4px; background: rgba(255,255,255,0.14); border-radius: 999px; overflow: hidden; cursor: pointer; }
.vd-prog > div { height: 100%; background: linear-gradient(90deg, #ff7a1a, #ff2d55); border-radius: 999px; }

/* Play/Cue/Sync widget */
.vd-pcs { height: 100%; display: flex; gap: 4px; padding: 3px; background: rgba(15,20,31,0.92); border: 1px solid rgba(255,255,255,0.07); border-radius: 8px; }
.vd-pad { flex: 0 0 auto; background: rgba(255,255,255,0.04); color: #c7d0e0; border: 1px solid rgba(255,255,255,0.09); border-radius: 6px; padding: 3px 8px; font-size: 9.5px; font-weight: 700; cursor: pointer; line-height: 1.1; }
.vd-pad:hover { border-color: #ff7a1a; color: #fff; background: rgba(255,122,26,0.12); }
.vd-pad.on { color: #07090e; border-color: transparent; }
.vd-pad.big { flex: 1; padding: 4px 10px; font-size: 10.5px; font-weight: 800; }

/* Loop / Hot Cue row */
.vd-row { height: 100%; display: flex; align-items: center; gap: 4px; padding: 3px 6px; background: rgba(15,20,31,0.92); border: 1px solid rgba(255,255,255,0.07); border-radius: 8px; overflow-x: auto; }
.vd-row::-webkit-scrollbar { height: 2px; }
.vd-row::-webkit-scrollbar-thumb { background: #2d364a; }
.vd-lbl { font-size: 7.5px; font-weight: 800; color: #7e89a3; letter-spacing: 0.5px; flex-shrink: 0; }

/* Tempo */
.vd-tempo { height: 100%; display: flex; align-items: center; gap: 6px; padding: 3px 8px; background: rgba(15,20,31,0.92); border: 1px solid rgba(255,255,255,0.07); border-radius: 8px; }
.vd-tempo span { font-size: 8.5px; font-weight: 800; color: #8893ab; letter-spacing: 0.5px; flex-shrink: 0; }
.vd-tempo input { flex: 1; height: 4px; margin: 0; cursor: ew-resize; min-width: 40px; }
.vd-tempo b { font-size: 10px; font-weight: 800; color: #ff8a00; min-width: 34px; text-align: right; font-variant-numeric: tabular-nums; flex-shrink: 0; }

/* EQ column */
.vd-eq { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: space-around; gap: 4px; padding: 6px 4px; background: linear-gradient(180deg, #131927 0%, #0c1019 100%); border: 1px solid rgba(255,255,255,0.08); border-radius: 10px; }
.vd-knob-wrap { display: flex; flex-direction: column; align-items: center; gap: 1px; user-select: none; }
.vd-knob { position: relative; border-radius: 50%; cursor: ns-resize; touch-action: none; display: flex; align-items: center; justify-content: center; flex-shrink: 0; filter: drop-shadow(0 2px 5px rgba(0,0,0,0.5)); }
.vd-knob-ring { position: absolute; inset: 0; border-radius: 50%; }
.vd-knob-body { position: absolute; inset: 3px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #232b3d, #0f131c 75%); border: 1px solid rgba(255,255,255,0.12); }
.vd-knob-ind { position: absolute; left: 50%; bottom: 50%; width: 2px; height: 42%; margin-left: -1px; background: #eef1f7; border-radius: 1px; transform-origin: 50% 100%; }
.vd-knob-lbl { font-size: 7px; font-weight: 700; color: #96a1b8; }

/* Fader */
.vd-fader { height: 100%; display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 4px 0; background: linear-gradient(180deg, #131927 0%, #0c1019 100%); border: 1px solid rgba(255,255,255,0.08); border-radius: 10px; }
.vd-fader-slider { flex: 1; width: 100%; display: flex; align-items: center; justify-content: center; overflow: hidden; }
.vd-fader-slider input { width: 78px; transform: rotate(-90deg); margin: 0; cursor: ns-resize; }
.vd-fader span { font-size: 8px; font-weight: 800; color: #8893ab; }

/* Cross / Master */
.vd-xwrap { height: 100%; display: flex; flex-direction: column; justify-content: center; gap: 2px; padding: 4px 8px; background: linear-gradient(180deg, #131927 0%, #0c1019 100%); border: 1px solid rgba(255,255,255,0.08); border-radius: 10px; }
.vd-xwrap .lbl { display: flex; justify-content: space-between; font-size: 7.5px; font-weight: 800; color: #7e89a3; }
.vd-xwrap input { width: 100%; accent-color: #ff7a1a; margin: 0; cursor: ew-resize; }

/* Library */
.vd-rail { height: 100%; display: flex; flex-direction: column; align-items: center; padding: 8px 0; gap: 6px; background: #0c1018; border: 1px solid rgba(255,255,255,0.07); border-radius: 10px; }
.vd-rbtn { width: 28px; height: 28px; border-radius: 7px; background: transparent; border: none; color: #7e89a3; font-size: 12px; cursor: pointer; }
.vd-rbtn:hover { background: rgba(255,255,255,0.06); color: #fff; }
.vd-rbtn.on { background: linear-gradient(135deg, #ff7a1a, #ff5e00); color: #07090e; }
.vd-hist { height: 100%; background: #0b0f17; border: 1px solid rgba(255,255,255,0.07); border-radius: 10px; padding: 8px 6px; overflow-y: auto; }
.vd-hist h5 { font-size: 9.5px; color: #7e89a3; margin: 0 0 6px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; }
.vd-hitem { width: 100%; text-align: left; background: transparent; border: none; color: #cbd5e1; font-size: 11px; padding: 5px 7px; border-radius: 5px; cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.vd-hitem:hover, .vd-hitem.on { background: rgba(255,122,26,0.12); color: #ff9d3b; }
.vd-search { height: 100%; display: flex; align-items: center; gap: 8px; padding: 0 10px; background: #0c1018; border: 1px solid rgba(255,255,255,0.07); border-radius: 10px; }
.vd-sbox { flex: 1; display: flex; align-items: center; gap: 6px; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.09); border-radius: 8px; padding: 4px 10px; min-width: 0; }
.vd-sbox input { background: transparent; border: none; outline: none; color: #fff; font-size: 11.5px; width: 100%; }
.vd-autopl { background: linear-gradient(135deg, #ff7a1a, #ff5e00); color: #fff; border: none; border-radius: 7px; padding: 5px 11px; font-size: 10.5px; font-weight: 800; cursor: pointer; flex-shrink: 0; }
.vd-grid { height: 100%; background: #080b11; border: 1px solid rgba(255,255,255,0.07); border-radius: 10px; padding: 10px; overflow-y: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; align-content: start; }
.vd-card { cursor: pointer; display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.vd-thumb { position: relative; width: 100%; aspect-ratio: 16/9; border-radius: 8px; overflow: hidden; background: #141b29; border: 1px solid rgba(255,255,255,0.07); box-shadow: 0 4px 12px rgba(0,0,0,0.45); }
.vd-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .2s; }
.vd-card:hover .vd-thumb img { transform: scale(1.05); }
.vd-dur { position: absolute; right: 5px; bottom: 5px; background: rgba(5,7,12,0.85); color: #fff; font-size: 9.5px; font-weight: 700; padding: 1px 5px; border-radius: 3px; }
.vd-hov { position: absolute; inset: 0; background: rgba(5,7,12,0.68); backdrop-filter: blur(2px); display: flex; align-items: center; justify-content: center; gap: 4px; opacity: 0; transition: opacity .15s; }
.vd-card:hover .vd-hov { opacity: 1; }
.vd-hov button { border: none; border-radius: 5px; padding: 4px 7px; font-size: 9.5px; font-weight: 800; cursor: pointer; }
.vd-ha { background: #38bdf8; color: #051018; }
.vd-hb { background: #ff8a00; color: #180d00; }
.vd-hq { background: rgba(255,255,255,0.16); color: #fff; }
.vd-cinfo { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.vd-art { font-size: 10.5px; font-weight: 700; color: #ff8a00; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.vd-crow { display: flex; justify-content: space-between; gap: 4px; align-items: center; min-width: 0; }
.vd-ctit { font-size: 10.5px; color: #dbe2f0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.vd-fav { background: transparent; border: none; color: #555e72; cursor: pointer; font-size: 11px; }
.vd-fav.on { color: #ff2d55; }

.vd-toast { position: fixed; bottom: 18px; right: 18px; background: rgba(18,24,38,0.95); color: #fff; border: 1px solid rgba(255,122,26,0.6); padding: 8px 14px; border-radius: 10px; font-size: 12px; font-weight: 600; z-index: 1200; box-shadow: 0 8px 24px rgba(0,0,0,0.5); }

.vd-modal-back { position: fixed; inset: 0; background: rgba(3,5,9,0.75); backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center; z-index: 1100; }
.vd-modal { width: 500px; max-width: 92vw; max-height: 82vh; overflow-y: auto; background: #111623; border: 1px solid rgba(255,255,255,0.1); border-radius: 14px; padding: 16px 18px; box-shadow: 0 24px 64px rgba(0,0,0,0.75); }
.vd-modal-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
.vd-modal-head h3 { font-size: 14px; font-weight: 800; color: #ff8a00; margin: 0; }
.vd-modal-x { background: transparent; border: none; color: #9aa3b5; font-size: 16px; cursor: pointer; }
.vd-modal-body { font-size: 12px; color: #d2d8e6; line-height: 1.55; }
.vd-modal-body h4 { font-size: 11px; font-weight: 800; color: #ff9d3b; margin: 12px 0 6px; letter-spacing: 0.4px; text-transform: uppercase; }
.vd-modal-body ol { margin: 0 0 8px 18px; padding: 0; }
.vd-modal-body li { margin-bottom: 4px; }
.vd-set-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.06); }
.vd-set-row span { font-size: 12px; color: #d2d8e6; }
.vd-set-row input[type="range"] { flex: 1; max-width: 150px; accent-color: #ff7a1a; }
.vd-set-row input[type="checkbox"] { accent-color: #ff7a1a; width: 15px; height: 15px; }
.vd-set-row b { color: #ff8a00; font-size: 11px; min-width: 36px; text-align: right; }
.vd-keys { width: 100%; border-collapse: collapse; }
.vd-keys td { padding: 5px 6px; border-bottom: 1px solid rgba(255,255,255,0.06); font-size: 11.5px; }
.vd-keys td:first-child { color: #ff9d3b; font-weight: 700; white-space: nowrap; width: 120px; }
.vd-kbd { display: inline-block; background: #1b2233; border: 1px solid #2d374e; border-radius: 4px; padding: 1px 6px; font-size: 10.5px; font-weight: 700; color: #eef1f7; }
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
function fmtClock(s: number) { return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }

/* ============ Shared context ============ */
type Ctx = {
  editMode: boolean; showToast: (m: string) => void;
  isRecording: boolean; recSeconds: number; toggleRecord: () => void;
  isFs: boolean; toggleFs: () => void;
  onSettings: () => void; onHelp: () => void;
  deckA: DeckState; deckB: DeckState;
  setDeckA: (fn: (d: DeckState) => DeckState) => void;
  setDeckB: (fn: (d: DeckState) => DeckState) => void;
  toggleA: (f?: boolean) => void; toggleB: (f?: boolean) => void;
  syncA: () => void; syncB: () => void;
  onApi: (k: string, api: YTPlayer) => void;
  volA: number; volB: number;
  fxSelA: FxKey; setFxSelA: (k: FxKey) => void;
  fxSelB: FxKey; setFxSelB: (k: FxKey) => void;
  hotCueA: (n: number) => void; hotCueB: (n: number) => void;
  crossfader: number; setCrossfader: (v: number) => void;
  masterVol: number; setMasterVol: (v: number) => void;
  history: string[]; query: string; setQuery: (v: string) => void;
  tab: "yt" | "fav" | "queue"; setTab: (t: "yt" | "fav" | "queue") => void;
  favs: Set<string>; toggleFav: (id: string) => void;
  filtered: Track[]; queue: Track[];
  loadTrack: (deck: "A" | "B", t: Track, auto?: boolean) => void;
  addToQueue: (t: Track) => void;
  runSearch: (v: string) => void;
  startAutoMix: () => void;
  waveRef: React.RefObject<HTMLCanvasElement | null>;
};

/* ============ Knob ============ */
function Knob({ label, value, min, max, onChange, color = "#ff8a00", size = 28 }: {
  label: string; value: number; min: number; max: number;
  onChange: (v: number) => void; color?: string; size?: number;
}) {
  const drag = useRef<{ y: number; v: number } | null>(null);
  const norm = Math.max(0, Math.min(1, (value - min) / (max - min || 1)));
  const angle = -135 + norm * 270;
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); drag.current = { y: e.clientY, v: value }; };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const dy = drag.current.y - e.clientY;
    const next = drag.current.v + (dy / 110) * (max - min);
    onChange(Math.max(min, Math.min(max, Math.round(next * 100) / 100)));
  };
  const onUp = (e: React.PointerEvent<HTMLDivElement>) => { drag.current = null; try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {} };
  return (
    <div className="vd-knob-wrap">
      <div className="vd-knob" style={{ width: size, height: size }}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
        title={`${label}: ${value}`}>
        <div className="vd-knob-ring" style={{ background: `conic-gradient(from 225deg, ${color} 0deg, ${color} ${norm * 270}deg, rgba(255,255,255,0.12) ${norm * 270}deg, rgba(255,255,255,0.12) 360deg)` }} />
        <div className="vd-knob-body"><div className="vd-knob-ind" style={{ transform: `rotate(${angle}deg)` }} /></div>
      </div>
      <span className="vd-knob-lbl">{label}</span>
    </div>
  );
}

/* ============ XY Pad ============ */
function XYPad({ x, y, onChange }: { x: number; y: number; onChange: (x: number, y: number) => void; }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const active = useRef(false);
  const setFrom = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const ny = Math.max(0, Math.min(1, 1 - (e.clientY - r.top) / r.height));
    onChange(Math.round(nx * 100), Math.round(ny * 100));
  };
  const down = (e: React.PointerEvent<HTMLDivElement>) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); active.current = true; setFrom(e); };
  const move = (e: React.PointerEvent<HTMLDivElement>) => { if (active.current) setFrom(e); };
  const up = (e: React.PointerEvent<HTMLDivElement>) => { active.current = false; try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {} };
  return (
    <div className="vd-xy" ref={ref} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <div className="vd-xy-grid" />
      <div className="vd-xy-v" style={{ left: `${x}%` }} />
      <div className="vd-xy-h" style={{ top: `${(1 - y / 100) * 100}%` }} />
      <div className="vd-xy-d" style={{ left: `${x}%`, top: `${(1 - y / 100) * 100}%` }} />
    </div>
  );
}

/* ============ Modal ============ */
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="vd-modal-back" onClick={onClose}>
      <div className="vd-modal" onClick={(e) => e.stopPropagation()}>
        <div className="vd-modal-head"><h3>{title}</h3><button className="vd-modal-x" onClick={onClose}>✕</button></div>
        <div className="vd-modal-body">{children}</div>
      </div>
    </div>
  );
}

/* ============ Stage (owns YT player) ============ */
function StageWidget({ deckKey, deck, accent, volume, onApi, onToggle, onSeek }: {
  deckKey: "A" | "B"; deck: DeckState; accent: string; volume: number;
  onApi: (k: string, api: YTPlayer) => void;
  onToggle: (f?: boolean) => void;
  onSeek: (t: number, commit: boolean, d?: number) => void;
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
          events: { onReady: (e: any) => { setReady(true); try { e.target.setVolume(volRef.current); } catch {} if (wantPlay.current || deck.isPlaying) e.target.playVideo(); } },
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

  useEffect(() => { volRef.current = volume; try { playerRef.current?.setVolume?.(volume); } catch {} }, [volume, ready]);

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

  return (
    <div className="vd-stage">
      {!deck.track && (
        <div className="vd-idle">
          <div className="vd-platter-wrap">
            <div className="vd-platter" style={{ boxShadow: `0 0 40px ${accent}55, inset 0 0 18px rgba(0,0,0,0.9)` }} />
            <div className="vd-tonearm" />
          </div>
        </div>
      )}
      <div ref={mountRef} className="vd-yt" style={{ opacity: deck.track ? 1 : 0 }} />
      {deck.track && (
        <>
          <div className="vd-icons"><button className="vd-ovb">CC</button><button className="vd-ovb">⚙</button></div>
          <button className="vd-play-big" onClick={() => onToggle()}>{deck.isPlaying ? "❚❚" : "▶"}</button>
          <div className="vd-ovbot">
            <span className="vd-time">{fmt(deck.currentTime)} / {fmt(deck.duration || 199)}</span>
            <div className="vd-prog" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); onSeek(((e.clientX - r.left) / r.width) * (deck.duration || 199), true); }}>
              <div style={{ width: `${prog}%` }} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/* ============ Waveform canvas ============ */
function WaveformWidget({ waveRef, playingA, playingB }: { waveRef: React.RefObject<HTMLCanvasElement | null>; playingA: boolean; playingB: boolean; }) {
  useEffect(() => {
    const c = waveRef.current; if (!c) return;
    const ctx = c.getContext("2d")!; let raf = 0; let tick = 0;
    const draw = () => {
      tick++;
      const w = (c.width = c.clientWidth * 2); const h = (c.height = c.clientHeight * 2);
      ctx.fillStyle = "#06080d"; ctx.fillRect(0, 0, w, h);
      const bars = 180; const bw = w / bars; const mid = h / 2;
      const aA = playingA ? 1 : 0.35; const aB = playingB ? 1 : 0.35;
      ctx.fillStyle = "#ff2d55";
      for (let i = 0; i < bars; i++) {
        const x = i * bw;
        const wave = Math.abs(Math.sin(i * 0.23 + tick * 0.12 * (playingA ? 2.4 : 0.4))) * Math.abs(Math.cos(i * 0.07 + tick * 0.04));
        const amp = (6 + wave * 40) * aA;
        ctx.fillRect(x + 1, mid - 2 - amp, Math.max(2, bw - 2.2), amp);
      }
      ctx.fillStyle = "#ff8a00";
      for (let i = 0; i < bars; i++) {
        const x = i * bw;
        const wave = Math.abs(Math.cos(i * 0.21 + tick * 0.11 * (playingB ? 2.3 : 0.4))) * Math.abs(Math.sin(i * 0.06 + tick * 0.05));
        const amp = (6 + wave * 40) * aB;
        ctx.fillRect(x + 1, mid + 2, Math.max(2, bw - 2.2), amp);
      }
      ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.fillRect(w * 0.5 - 1.5, 0, 3, h);
      raf = requestAnimationFrame(draw);
    };
    draw(); return () => cancelAnimationFrame(raf);
  }, [playingA, playingB, waveRef]);
  return <div className="vd-wave"><canvas ref={waveRef} /></div>;
}

/* ============ Render each widget type ============ */
function renderWidget(type: WidgetType, ctx: Ctx): React.ReactNode {
  switch (type) {
    case "logo":
      return (
        <div className="vd-logo-widget">
          <span style={{ color: "#fff", fontWeight: 900, fontSize: 17 }}>VIBE</span>
          <span style={{ color: "#ff7a1a", fontWeight: 900, fontSize: 17 }}>DJ</span>
          <span className="vd-tag">The most fun and easy DJ app</span>
        </div>
      );
    case "recordBtn":
      return (
        <button className={`vd-rec ${ctx.isRecording ? "on" : ""}`} onClick={ctx.toggleRecord}>
          <span style={{ color: ctx.isRecording ? "#fff" : "#ff2d55" }}>●</span>
          {ctx.isRecording ? `REC ${fmtClock(ctx.recSeconds)}` : "REC"}
        </button>
      );
    case "settingsBtn":
      return <button className="vd-ib" title="Settings" onClick={ctx.onSettings}>⚙</button>;
    case "fullscreenBtn":
      return <button className="vd-ib" title="Fullscreen" onClick={ctx.toggleFs}>{ctx.isFs ? "🗗" : "⛶"}</button>;
    case "helpBtn":
      return <button className="vd-ib" title="Help" onClick={ctx.onHelp}>?</button>;
    case "waveform":
      return <WaveformWidget waveRef={ctx.waveRef} playingA={ctx.deckA.isPlaying} playingB={ctx.deckB.isPlaying} />;

    /* Deck headers */
    case "deckHeaderA": case "deckHeaderB": {
      const isA = type === "deckHeaderA";
      const d = isA ? ctx.deckA : ctx.deckB;
      const accent = isA ? "#38bdf8" : "#ff8a00";
      return (
        <div className="vd-dh">
          <span className="vd-badge" style={{ background: accent }}>{isA ? "A" : "B"}</span>
          <span className="vd-dt">{d.track ? `${d.track.title} — ${d.track.artist}` : `Deck ${isA ? "A" : "B"} — empty`}</span>
          <span className="vd-pill bpm">{d.bpm} BPM</span>
          <span className="vd-pill">{fmtClock(Math.floor(d.currentTime))} / {fmtClock(Math.floor(d.duration || 0))}</span>
        </div>
      );
    }
    case "fxPadA": case "fxPadB": {
      const isA = type === "fxPadA";
      const d = isA ? ctx.deckA : ctx.deckB;
      const setter = isA ? ctx.setDeckA : ctx.setDeckB;
      return (
        <div className="vd-fx-pad-wrap">
          <div className="vd-xy-labels"><span>FLANGER</span><span>REVERB</span></div>
          <XYPad x={d.flanger} y={d.reverb} onChange={(x, y) => setter((dx) => ({ ...dx, flanger: x, reverb: y }))} />
        </div>
      );
    }
    case "fxTabsA": case "fxTabsB": {
      const isA = type === "fxTabsA";
      const d = isA ? ctx.deckA : ctx.deckB;
      const setter = isA ? ctx.setDeckA : ctx.setDeckB;
      const accent = isA ? "#38bdf8" : "#ff8a00";
      const list: { k: FxKey; label: string }[] = [
        { k: "flanger", label: "FLNG" }, { k: "echo", label: "ECHO" },
        { k: "reverb", label: "REV" }, { k: "delay", label: "DLY" },
      ];
      const selFn = isA ? ctx.setFxSelA : ctx.setFxSelB;
      return (
        <div className="vd-fx-tabs">
          {list.map(({ k, label }) => {
            const on = d[k] > 0;
            return (
              <button key={k} className={`vd-fx-tab ${on ? "on" : ""}`}
                style={on ? { background: `linear-gradient(135deg, ${accent}, #ff5e00)` } : undefined}
                onClick={() => { selFn(k); if (d[k] === 0) setter((x) => ({ ...x, [k]: 50 })); }}>
                {label}
              </button>
            );
          })}
        </div>
      );
    }
    case "fxMixA": case "fxMixB": {
      const isA = type === "fxMixA";
      const d = isA ? ctx.deckA : ctx.deckB;
      const setter = isA ? ctx.setDeckA : ctx.setDeckB;
      const accent = isA ? "#38bdf8" : "#ff8a00";
      const sel = isA ? ctx.fxSelA : ctx.fxSelB;
      return (
        <div className="vd-fx-mix">
          <div className="lbl"><span>MIX · {sel.toUpperCase()}</span><b>{d[sel]}</b></div>
          <input type="range" min={0} max={100} value={d[sel]}
            onChange={(e) => setter((x) => ({ ...x, [sel]: Number(e.target.value) }))}
            style={{ accentColor: accent }} />
        </div>
      );
    }
    case "stageA": return <StageWidget deckKey="A" deck={ctx.deckA} accent="#38bdf8" volume={ctx.volA} onApi={ctx.onApi} onToggle={ctx.toggleA}
      onSeek={(t, _c, dd) => ctx.setDeckA((x) => ({ ...x, currentTime: t, duration: dd || x.duration || 199 }))} />;
    case "stageB": return <StageWidget deckKey="B" deck={ctx.deckB} accent="#ff8a00" volume={ctx.volB} onApi={ctx.onApi} onToggle={ctx.toggleB}
      onSeek={(t, _c, dd) => ctx.setDeckB((x) => ({ ...x, currentTime: t, duration: dd || x.duration || 199 }))} />;

    case "playCueA": case "playCueB": {
      const isA = type === "playCueA";
      const d = isA ? ctx.deckA : ctx.deckB;
      const accent = isA ? "#38bdf8" : "#ff8a00";
      const toggle = isA ? ctx.toggleA : ctx.toggleB;
      const setter = isA ? ctx.setDeckA : ctx.setDeckB;
      const sync = isA ? ctx.syncA : ctx.syncB;
      return (
        <div className="vd-pcs">
          <button className="vd-pad" onClick={() => { setter((x) => ({ ...x, currentTime: 0 })); toggle(true); }}>CUE</button>
          <button className="vd-pad big on" style={{ background: accent }} onClick={() => toggle()}>{d.isPlaying ? "❚❚" : "▶"}</button>
          <button className="vd-pad" onClick={sync}>SYNC</button>
        </div>
      );
    }
    case "loopA": case "loopB": {
      const isA = type === "loopA";
      const d = isA ? ctx.deckA : ctx.deckB;
      const setter = isA ? ctx.setDeckA : ctx.setDeckB;
      const accent = isA ? "#38bdf8" : "#ff8a00";
      return (
        <div className="vd-row">
          <span className="vd-lbl">LOOP</span>
          {[1, 2, 4, 8, 16].map((l) => (
            <button key={l} className={`vd-pad ${d.loop === l ? "on" : ""}`}
              style={d.loop === l ? { background: accent } : undefined}
              onClick={() => setter((x) => ({ ...x, loop: l }))}>{l}</button>
          ))}
        </div>
      );
    }
    case "hotCueA": case "hotCueB": {
      const isA = type === "hotCueA";
      const hc = isA ? ctx.hotCueA : ctx.hotCueB;
      return (
        <div className="vd-row">
          <span className="vd-lbl">HOT</span>
          {[1, 2, 3, 4].map((n) => <button key={n} className="vd-pad" onClick={() => hc(n)}>{n}</button>)}
        </div>
      );
    }
    case "tempoA": case "tempoB": {
      const isA = type === "tempoA";
      const d = isA ? ctx.deckA : ctx.deckB;
      const setter = isA ? ctx.setDeckA : ctx.setDeckB;
      const accent = isA ? "#38bdf8" : "#ff8a00";
      return (
        <div className="vd-tempo">
          <span>TEMPO</span>
          <input type="range" min={0.5} max={2} step={0.01} value={d.speed}
            onChange={(e) => setter((x) => ({ ...x, speed: Number(e.target.value) }))}
            style={{ accentColor: accent }} />
          <b>{d.speed.toFixed(2)}x</b>
        </div>
      );
    }
    case "eqA": case "eqB": {
      const isA = type === "eqA";
      const d = isA ? ctx.deckA : ctx.deckB;
      const setter = isA ? ctx.setDeckA : ctx.setDeckB;
      const accent = isA ? "#38bdf8" : "#ff8a00";
      return (
        <div className="vd-eq">
          <Knob label="Hi"   value={d.high}   min={-12} max={12}  color={accent}  onChange={(v) => setter((x) => ({ ...x, high: v }))} />
          <Knob label="Mid"  value={d.mid}    min={-12} max={12}  color={accent}  onChange={(v) => setter((x) => ({ ...x, mid: v }))} />
          <Knob label="Lo"   value={d.low}    min={-12} max={12}  color="#ff2d55" onChange={(v) => setter((x) => ({ ...x, low: v }))} />
          <Knob label="Filt" value={d.filter} min={0}   max={100} color="#ff8a00" onChange={(v) => setter((x) => ({ ...x, filter: v }))} />
        </div>
      );
    }
    case "faderA": case "faderB": {
      const isA = type === "faderA";
      const d = isA ? ctx.deckA : ctx.deckB;
      const setter = isA ? ctx.setDeckA : ctx.setDeckB;
      const accent = isA ? "#38bdf8" : "#ff8a00";
      return (
        <div className="vd-fader">
          <div className="vd-fader-slider">
            <input type="range" min={0} max={100} value={d.level}
              onChange={(e) => setter((x) => ({ ...x, level: Number(e.target.value) }))}
              style={{ accentColor: accent }} />
          </div>
          <span>{isA ? "A" : "B"}</span>
        </div>
      );
    }
    case "crossfader":
      return (
        <div className="vd-xwrap">
          <div className="lbl"><span>A</span><span>CROSSFADER</span><span>B</span></div>
          <input type="range" min={0} max={100} value={ctx.crossfader}
            onChange={(e) => ctx.setCrossfader(Number(e.target.value))} />
        </div>
      );
    case "masterVol":
      return (
        <div className="vd-xwrap">
          <div className="lbl"><span>MASTER VOLUME</span><b>{ctx.masterVol}%</b></div>
          <input type="range" min={0} max={100} value={ctx.masterVol}
            onChange={(e) => ctx.setMasterVol(Number(e.target.value))} />
        </div>
      );
    case "libRail":
      return (
        <div className="vd-rail">
          <button className={`vd-rbtn ${ctx.tab === "fav" ? "on" : ""}`} title="Favorites" onClick={() => ctx.setTab("fav")}>★</button>
          <button className={`vd-rbtn ${ctx.tab === "yt" ? "on" : ""}`} title="YouTube" onClick={() => ctx.setTab("yt")}>▶</button>
          <button className={`vd-rbtn ${ctx.tab === "queue" ? "on" : ""}`} title="Queue" onClick={() => ctx.setTab("queue")}>☰</button>
        </div>
      );
    case "libHistory":
      return (
        <div className="vd-hist">
          <h5>Search history</h5>
          {ctx.history.map((h, i) => (
            <button key={i} className={`vd-hitem ${ctx.query.toLowerCase() === h.toLowerCase() ? "on" : ""}`} onClick={() => ctx.runSearch(h)}>{h}</button>
          ))}
        </div>
      );
    case "libSearch":
      return (
        <div className="vd-search">
          <div className="vd-sbox">
            <span>🔍</span>
            <input value={ctx.query} onChange={(e) => ctx.setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") ctx.runSearch(ctx.query); }}
              placeholder="Search or paste a YouTube URL..." />
            {ctx.query && <button style={{ background: "transparent", border: "none", color: "#8b94a8", cursor: "pointer" }} onClick={() => ctx.setQuery("")}>✕</button>}
          </div>
          <button className="vd-autopl" onClick={ctx.startAutoMix}>AutoMix playlist</button>
        </div>
      );
    case "libGrid":
      if (ctx.tab === "queue") {
        return (
          <div className="vd-grid" style={{ display: "block" }}>
            {ctx.queue.length === 0 ? (
              <div style={{ color: "#8b94a8", padding: 20, textAlign: "center" }}>Queue is empty.</div>
            ) : ctx.queue.map((t, i) => (
              <div key={i} onClick={() => ctx.loadTrack("A", t, true)}
                style={{ padding: 8, background: "#121826", borderRadius: 8, marginBottom: 6, display: "flex", justifyContent: "space-between", fontSize: 12, cursor: "pointer", border: "1px solid rgba(255,255,255,0.06)" }}>
                <span>{i + 1}. {t.title}</span><span style={{ color: "#ff8a00" }}>{t.artist}</span>
              </div>
            ))}
          </div>
        );
      }
      return (
        <div className="vd-grid">
          {ctx.filtered.map((t) => {
            const fav = ctx.favs.has(t.id);
            return (
              <div key={t.id} className="vd-card" onClick={() => ctx.loadTrack("A", t, true)}>
                <div className="vd-thumb" style={{ background: `linear-gradient(135deg, ${t.grad[0]}, ${t.grad[1]})` }}>
                  {t.ytId && <img src={`https://img.youtube.com/vi/${t.ytId}/mqdefault.jpg`} alt={t.title} loading="lazy" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />}
                  <span className="vd-dur">{t.duration}</span>
                  <div className="vd-hov">
                    <button className="vd-ha" onClick={(e) => { e.stopPropagation(); ctx.loadTrack("A", t, true); }}>Play A</button>
                    <button className="vd-hb" onClick={(e) => { e.stopPropagation(); ctx.loadTrack("B", t, true); }}>Play B</button>
                    <button className="vd-hq" onClick={(e) => { e.stopPropagation(); ctx.addToQueue(t); }}>+ Queue</button>
                  </div>
                </div>
                <div className="vd-cinfo">
                  <div className="vd-art">{t.artist}</div>
                  <div className="vd-crow">
                    <div className="vd-ctit">{t.title}</div>
                    <button className={`vd-fav ${fav ? "on" : ""}`} onClick={(e) => { e.stopPropagation(); ctx.toggleFav(t.id); }}>♥</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      );
  }
}

/* ============ Editable widget wrapper ============ */
function EditableWidget({ widget, editMode, onChange, onDelete, children, hasOverlap }: {
  widget: WidgetInstance; editMode: boolean; hasOverlap: boolean;
  onChange: (next: WidgetInstance) => void;
  onDelete: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ mode: "move" | "resize"; startX: number; startY: number; startW: WidgetInstance } | null>(null);

  const startDrag = (e: React.PointerEvent, mode: "move" | "resize") => {
    e.preventDefault(); e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { mode, startX: e.clientX, startY: e.clientY, startW: { ...widget } };
  };
  const onMove = (e: React.PointerEvent) => {
    if (!dragRef.current || !ref.current) return;
    const grid = ref.current.parentElement; if (!grid) return;
    const rect = grid.getBoundingClientRect();
    const cellW = (rect.width - (GRID_COLS - 1) * GRID_GAP) / GRID_COLS;
    const cellH = (rect.height - (GRID_ROWS - 1) * GRID_GAP) / GRID_ROWS;
    const ds = dragRef.current;
    const dx = (e.clientX - ds.startX) / cellW;
    const dy = (e.clientY - ds.startY) / cellH;
    const sl = ds.startW;
    let next = { ...sl };
    if (ds.mode === "move") {
      next.x = Math.max(0, Math.min(GRID_COLS - sl.w, Math.round(sl.x + dx)));
      next.y = Math.max(0, Math.min(GRID_ROWS - sl.h, Math.round(sl.y + dy)));
    } else {
      next.w = Math.max(1, Math.min(GRID_COLS - sl.x, Math.round(sl.w + dx)));
      next.h = Math.max(1, Math.min(GRID_ROWS - sl.y, Math.round(sl.h + dy)));
    }
    onChange(next);
  };
  const endDrag = (e: React.PointerEvent) => { dragRef.current = null; try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch {} };

  const info = WIDGET_INFO[widget.type];
  return (
    <div ref={ref}
      className={`vd-widget ${editMode ? "editing" : ""} ${editMode && hasOverlap ? "overlap" : ""}`}
      style={{
        gridColumn: `${widget.x + 1} / span ${widget.w}`,
        gridRow: `${widget.y + 1} / span ${widget.h}`,
      }}>
      <div className="vd-widget-inner">{children}</div>
      {editMode && (
        <>
          <div className="vd-widget-blocker" />
          <div className="vd-widget-bar"
            onPointerDown={(e) => startDrag(e, "move")}
            onPointerMove={onMove} onPointerUp={endDrag} onPointerCancel={endDrag}>
            <span>⠿ {info.label}</span>
            <button className="vd-widget-del" title="Delete"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); onDelete(); }}>✕</button>
          </div>
          <div className="vd-widget-resize"
            onPointerDown={(e) => startDrag(e, "resize")}
            onPointerMove={onMove} onPointerUp={endDrag} onPointerCancel={endDrag} />
        </>
      )}
    </div>
  );
}

/* ============ Palette modal ============ */
function Palette({ widgets, onAdd, onClose }: { widgets: WidgetInstance[]; onAdd: (t: WidgetType) => void; onClose: () => void }) {
  const used = new Set(widgets.map((w) => w.type));
  const byCat: Record<string, WidgetType[]> = {};
  (Object.keys(WIDGET_INFO) as WidgetType[]).forEach((t) => {
    const c = WIDGET_INFO[t].category;
    (byCat[c] = byCat[c] || []).push(t);
  });
  return (
    <Modal title="Widget Palette — click to add" onClose={onClose}>
      {Object.entries(byCat).map(([cat, types]) => (
        <div key={cat}>
          <div className="vd-pal-cat">{cat}</div>
          <div className="vd-palette">
            {types.map((t) => (
              <button key={t} className="vd-pal-btn" disabled={used.has(t)} onClick={() => onAdd(t)}>
                <span>{WIDGET_INFO[t].label}</span>
                <span style={{ marginLeft: "auto", fontSize: 9, color: used.has(t) ? "#5b6577" : "#ff9d3b" }}>{used.has(t) ? "used" : "+ add"}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </Modal>
  );
}

/* ============ App ============ */
export default function App() {
  const [widgets, setWidgets] = useState<WidgetInstance[]>(() => loadWidgets());
  const [editMode, setEditMode] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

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
  const [fxSelA, setFxSelA] = useState<FxKey>("flanger");
  const [fxSelB, setFxSelB] = useState<FxKey>("flanger");

  const showToast = (m: string) => { setToast(m); window.setTimeout(() => setToast((t) => (t === m ? "" : t)), 2400); };

  const blank = (bpm: number): DeckState => ({ track: null, isPlaying: false, currentTime: 0, duration: 0, bpm, speed: 1, loop: 4, flanger: 0, reverb: 0, echo: 0, delay: 0, low: 0, mid: 0, high: 0, filter: 100, gain: 100, level: 100 });
  const [deckA, setDeckA] = useState<DeckState>(() => ({ ...blank(102), flanger: 25 }));
  const [deckB, setDeckB] = useState<DeckState>(() => ({ ...blank(98), flanger: 40 }));

  const apiRef = useRef<{ A?: YTPlayer; B?: YTPlayer }>({});
  const onApi = useCallback((k: string, api: YTPlayer) => { if (k === "A") apiRef.current.A = api; else apiRef.current.B = api; }, []);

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
  const addToQueue = (track: Track) => { setQueue((q) => [...q, track]); showToast(`Queued "${track.title}"`); };
  const toggleFav = (id: string) => { setFavs((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; }); };
  const startAutoMix = () => {
    setQueue(filtered.slice(0, 6));
    if (filtered[0]) loadTrack("A", filtered[0], true);
    if (filtered[1]) setTimeout(() => loadTrack("B", filtered[1], true), 300);
    showToast("AutoMix started");
  };

  useEffect(() => {
    const onFs = () => setIsFs(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);
  const toggleFs = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => showToast("Fullscreen blocked"));
  };

  const recRef = useRef<{ recorder: MediaRecorder | null; stream: MediaStream | null; timer: number | null; mode: "real" | "sim" | "idle" }>({ recorder: null, stream: null, timer: null, mode: "idle" });
  const stopTimer = () => { if (recRef.current.timer) { window.clearInterval(recRef.current.timer); recRef.current.timer = null; } };
  const stopRecording = () => {
    stopTimer(); const r = recRef.current; const wasReal = r.mode === "real"; r.mode = "idle";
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
      recRef.current.mode = "sim"; setIsRecording(true); setRecSeconds(0); stopTimer();
      recRef.current.timer = window.setInterval(() => setRecSeconds((s) => s + 1), 1000);
      showToast("Simulated recording (tab audio not shared)");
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
      if (e.key === "Escape") { if (editMode) { setEditMode(false); return; } setHelpOpen(false); setSettingsOpen(false); setPaletteOpen(false); return; }
      if (helpOpen || settingsOpen || paletteOpen) return;
      if (e.shiftKey && (e.key === "l" || e.key === "L")) { e.preventDefault(); setEditMode((m) => !m); return; }
      if (editMode) return;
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
  }, [deckA.isPlaying, deckB.isPlaying, isRecording, helpOpen, settingsOpen, shortcuts, editMode, paletteOpen]);

  const waveRef = useRef<HTMLCanvasElement | null>(null);

  const attemptLayoutChange = useCallback((type: WidgetType, candidate: WidgetInstance) => {
    setWidgets((prev) => {
      const next = prev.map((w) => (w.type === type ? candidate : w));
      try { localStorage.setItem(LS_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);

  const deleteWidget = (type: WidgetType) => {
    setWidgets((prev) => {
      const next = prev.filter((w) => w.type !== type);
      try { localStorage.setItem(LS_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
    showToast(`Removed "${WIDGET_INFO[type].label}" — click Add Widget to restore`);
  };

  const addWidget = (type: WidgetType) => {
    setWidgets((prev) => {
      if (prev.some((w) => w.type === type)) return prev;
      const info = WIDGET_INFO[type];
      const spot = findFreeSpot(prev, info.defaultW, info.defaultH);
      if (!spot) { showToast("No room — delete or resize something first"); return prev; }
      const inst: WidgetInstance = { type, x: spot.x, y: spot.y, w: info.defaultW, h: info.defaultH };
      const next = [...prev, inst];
      try { localStorage.setItem(LS_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
    setPaletteOpen(false);
    showToast(`Added "${WIDGET_INFO[type].label}"`);
  };

  const resetLayout = () => {
    setWidgets(DEFAULT_WIDGETS);
    try { localStorage.removeItem(LS_KEY); } catch {}
    showToast("Layout reset to default");
  };

  const copyLayout = async () => {
    const json = JSON.stringify(widgets, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      showToast("Layout JSON copied — paste it to me to bake in");
    } catch {
      window.prompt("Copy this JSON:", json);
    }
  };

  const ctx: Ctx = {
    editMode, showToast,
    isRecording, recSeconds, toggleRecord,
    isFs, toggleFs,
    onSettings: () => setSettingsOpen(true), onHelp: () => setHelpOpen(true),
    deckA, deckB, setDeckA, setDeckB,
    toggleA: (f) => toggle("A", f), toggleB: (f) => toggle("B", f),
    syncA: () => sync("A"), syncB: () => sync("B"),
    onApi, volA, volB,
    fxSelA, setFxSelA, fxSelB, setFxSelB,
    hotCueA: (n) => hotCue("A", n), hotCueB: (n) => hotCue("B", n),
    crossfader, setCrossfader,
    masterVol, setMasterVol,
    history, query, setQuery, tab, setTab,
    favs, toggleFav,
    filtered, queue,
    loadTrack, addToQueue, runSearch, startAutoMix,
    waveRef,
  };

  return (
    <div className="vd-root">
      <style>{CSS}</style>

      <div className="vd-canvas">
        {widgets.map((w) => {
          const hasOverlap = widgets.some((o) => o !== w && overlaps(w, o));
          return (
            <EditableWidget key={w.type} widget={w} editMode={editMode}
              hasOverlap={hasOverlap}
              onChange={(next) => attemptLayoutChange(w.type, next)}
              onDelete={() => deleteWidget(w.type)}>
              {renderWidget(w.type, ctx)}
            </EditableWidget>
          );
        })}
      </div>

      {editMode && <div className="vd-grid-overlay" />}

      <div className="vd-toolbar">
        <button className={editMode ? "on" : ""} onClick={() => setEditMode((e) => !e)}>
          {editMode ? "✓ Done" : "✎ Edit"}
        </button>
        {editMode && (
          <>
            <button onClick={() => setPaletteOpen(true)}>+ Add Widget</button>
            <button onClick={resetLayout}>Reset</button>
            <button onClick={copyLayout}>Copy JSON</button>
          </>
        )}
      </div>

      {paletteOpen && <Palette widgets={widgets} onAdd={addWidget} onClose={() => setPaletteOpen(false)} />}

      {helpOpen && (
        <Modal title="Help & Shortcuts" onClose={() => setHelpOpen(false)}>
          <h4>Layout Editor</h4>
          <ol>
            <li>Click <b>✎ Edit</b> (top-right) or press <span className="vd-kbd">Shift+L</span>.</li>
            <li>Every feature is now its own widget — drag the orange bar to move, drag the corner to resize, click <b>✕</b> to delete.</li>
            <li><b>+ Add Widget</b> opens a palette of everything you can add back (Header, Deck A, Deck B, Mixer, Library).</li>
            <li>Widgets snap to a 24×24 grid. If two widgets overlap, both get a red outline as warning.</li>
            <li>Layout auto-saves to your browser. <b>Reset</b> returns to defaults.</li>
            <li>When done, click <b>Copy JSON</b> and send it to me — I'll hardcode it as the permanent default.</li>
          </ol>
          <h4>Keyboard Shortcuts</h4>
          <table className="vd-keys">
            <tbody>
              <tr><td><span className="vd-kbd">Space</span></td><td>Play / Pause Deck A</td></tr>
              <tr><td><span className="vd-kbd">Shift</span>+<span className="vd-kbd">Space</span></td><td>Play / Pause Deck B</td></tr>
              <tr><td><span className="vd-kbd">R</span></td><td>Record</td></tr>
              <tr><td><span className="vd-kbd">F</span></td><td>Fullscreen</td></tr>
              <tr><td><span className="vd-kbd">←</span>/<span className="vd-kbd">→</span></td><td>Crossfader</td></tr>
              <tr><td><span className="vd-kbd">Shift</span>+<span className="vd-kbd">L</span></td><td>Toggle Edit Layout</td></tr>
              <tr><td><span className="vd-kbd">?</span></td><td>Help</td></tr>
              <tr><td><span className="vd-kbd">Esc</span></td><td>Close / Exit edit</td></tr>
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
          <div className="vd-set-row"><span>AutoMix</span><input type="checkbox" checked={autoMix} onChange={(e) => setAutoMix(e.target.checked)} /></div>
          <div className="vd-set-row"><span>Keyboard shortcuts</span><input type="checkbox" checked={shortcuts} onChange={(e) => setShortcuts(e.target.checked)} /></div>
          <div className="vd-set-row"><span>Normalize audio</span><input type="checkbox" checked={normalize} onChange={(e) => setNormalize(e.target.checked)} /></div>
        </Modal>
      )}

      {toast && <div className="vd-toast">{toast}</div>}
    </div>
  );
}
