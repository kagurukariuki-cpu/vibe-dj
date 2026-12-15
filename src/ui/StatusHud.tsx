import { useEffect, useState } from 'react';
import { pingServer } from '../engine/youtubeClient';
import { useDeckStore } from '../store/deckStore';

export function StatusHud({ onHelp }: { onHelp: () => void }) {
  const [serverOk, setServerOk] = useState<boolean | null>(null);
  const [fps, setFps] = useState(60);
  const [clock, setClock] = useState(() => new Date());
  const [audioInfo, setAudioInfo] = useState('--');
  const recording = useDeckStore((s) => s.recording);
  const autoGain = useDeckStore((s) => s.autoGain);
  const setAutoGain = useDeckStore((s) => s.setAutoGain);

  useEffect(() => {
    let alive = true;
    const ping = () => pingServer().then((v) => alive && setServerOk(v));
    ping();
    const id = window.setInterval(ping, 10000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  useEffect(() => {
    let raf = 0;
    let frames = 0;
    let last = performance.now();
    const loop = (t: number) => {
      frames++;
      if (t - last >= 500) {
        setFps(Math.round((frames * 1000) / (t - last)));
        frames = 0;
        last = t;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const tick = () => {
      const ctx = (window as any).__vibeEngine?.context as AudioContext | undefined;
      if (ctx) {
        const lat = ((ctx as any).baseLatency ?? 0) * 1000;
        setAudioInfo(`${(ctx.sampleRate / 1000).toFixed(1)}k · ${lat.toFixed(1)}ms`);
      }
    };
    tick();
    const id = window.setInterval(tick, 2000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="status-hud">
      <span
        className={`hud-item hud-server ${serverOk ? 'ok' : serverOk === false ? 'bad' : ''}`}
        title="Helper server (port 3001)"
      >
        <i className="hud-dot" /> {serverOk ? 'SERVER' : serverOk === false ? 'OFFLINE' : '…'}
      </span>
      <span className="hud-item" title="Audio engine">{audioInfo}</span>
      <span className="hud-item" title="Frames per second">{fps} FPS</span>
      {recording && <span className="hud-item hud-rec">● REC</span>}
      <button
        className={`hud-chip ${autoGain ? 'on' : ''}`}
        onClick={() => setAutoGain(!autoGain)}
        title="Auto gain — normalizes track RMS on load"
      >
        AUTO GAIN
      </button>
      <span className="hud-item hud-clock">
        {clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </span>
      <button className="hud-chip" onClick={onHelp} title="Keyboard shortcuts (?)">?</button>
    </div>
  );
}
