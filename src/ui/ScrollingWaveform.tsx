import { useEffect, useRef } from 'react';
import type { DeckId } from '../store/deckStore';
import type { AudioEngine } from '../engine/AudioEngine';

interface Props {
  engineRef: React.RefObject<AudioEngine | null>;
  deck?: DeckId;
  peaks: Float32Array | null;
  duration: number;
  playing: boolean;
  bpm?: number;
  accent?: 'A' | 'B' | 'master';
  height?: number;
  variant?: 'master' | 'deck';
}

export function ScrollingWaveform({
  engineRef,
  deck,
  peaks,
  duration,
  playing,
  bpm = 0,
  accent = 'master',
  variant = 'deck',
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let raf = 0;
    let lastW = 0;
    let lastH = 0;
    let dpr = 1;

    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) {
        raf = requestAnimationFrame(draw);
        return;
      }

      if (Math.abs(rect.width - lastW) > 0.5 || Math.abs(rect.height - lastH) > 0.5) {
        dpr = window.devicePixelRatio || 1;
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
        lastW = rect.width;
        lastH = rect.height;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const w = rect.width;
      const h = rect.height;
      const mid = h / 2;

      // Background
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      if (accent === 'A') {
        bg.addColorStop(0, '#0b1220');
        bg.addColorStop(1, '#05070d');
      } else if (accent === 'B') {
        bg.addColorStop(0, '#120b17');
        bg.addColorStop(1, '#07050a');
      } else {
        bg.addColorStop(0, '#0d111a');
        bg.addColorStop(1, '#03050a');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const pos = deck ? (engineRef.current?.getDeckPosition(deck) ?? 0) : 0;
      const hasPeaks = !!peaks && peaks.length > 0 && duration > 0;
      const now = performance.now() / 1000;

      // Window length in seconds
      const windowSec = hasPeaks ? Math.min(duration, Math.max(10, duration * 0.22)) : 12;
      const playheadX = variant === 'master' ? w * 0.5 : w * 0.42;

      if (hasPeaks) {
        const n = peaks.length;
        const tStart = pos - (playheadX / w) * windowSec;
        const tEnd = tStart + windowSec;
        const barW = 2;
        const step = barW + 1;

        for (let x = 0; x < w; x += step) {
          const frac = (x + barW / 2) / w;
          const t = tStart + frac * windowSec;
          const inRange = t >= 0 && t <= duration;

          let amp = 0;
          if (inRange) {
            const idx = Math.min(n - 1, Math.max(0, Math.floor((t / duration) * n)));
            amp = Math.max(0.03, Math.min(1, peaks[idx] || 0));
          } else if (!playing) {
            // Gentle idle ripple even off-track
            amp = 0.05 + 0.03 * Math.sin(x * 0.05 + now * 2);
          }

          const barH = Math.max(2, amp * (h * 0.86));
          const passed = t < pos && inRange;

          let color = '#64748b';
          if (accent === 'A') {
            color = passed ? '#ff8a00' : '#ff4da6';
          } else if (accent === 'B') {
            color = passed ? '#00d0ff' : '#7c6cff';
          } else {
            // master blend: orange left, cyan right
            color = x < w / 2
              ? passed ? '#ff9500' : '#ff4da6'
              : passed ? '#00d0ff' : '#7c6cff';
          }

          ctx.fillStyle = color;
          ctx.globalAlpha = inRange ? 0.92 : 0.25;
          ctx.fillRect(x, mid - barH / 2, barW, barH);
        }
        ctx.globalAlpha = 1;

        // Beat grid ticks if BPM known
        if (bpm > 0) {
          const beatSec = 60 / bpm;
          const firstBeat = Math.ceil(tStart / beatSec) * beatSec;
          for (let bt = firstBeat; bt <= tEnd; bt += beatSec) {
            const bx = ((bt - tStart) / windowSec) * w;
            const beatNum = Math.round(bt / beatSec);
            const isBar = beatNum % 4 === 0;
            ctx.strokeStyle = isBar
              ? 'rgba(255,255,255,0.22)'
              : 'rgba(255,255,255,0.08)';
            ctx.lineWidth = isBar ? 1.2 : 0.8;
            ctx.beginPath();
            ctx.moveTo(bx, 0);
            ctx.lineTo(bx, h);
            ctx.stroke();
          }
        }
      } else {
        // Animated idle waveform so it visibly moves like YouDJ/VDJ
        const barW = 2;
        const step = barW + 2;
        const shift = (now * 42) % step;
        for (let x = -step; x < w + step; x += step) {
          const px = x - shift;
          const wave =
            0.25 +
            0.2 * Math.sin((px + now * 80) * 0.035) +
            0.14 * Math.sin((px - now * 60) * 0.09);
          const barH = Math.max(3, wave * h * 0.8);
          ctx.fillStyle = accent === 'B' ? 'rgba(255,149,0,0.55)' : 'rgba(0,208,255,0.55)';
          ctx.fillRect(px, mid - barH / 2, barW, barH);
        }
      }

      // Center / fixed playhead line
      ctx.strokeStyle = accent === 'A'
        ? '#ff8a00'
        : accent === 'B'
        ? '#ff9500'
        : '#ffffff';
      ctx.lineWidth = variant === 'master' ? 2 : 1.6;
      ctx.beginPath();
      ctx.moveTo(playheadX, 0);
      ctx.lineTo(playheadX, h);
      ctx.stroke();

      // Playhead marker cap
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(playheadX - 4, 0);
      ctx.lineTo(playheadX + 4, 0);
      ctx.lineTo(playheadX, 6);
      ctx.closePath();
      ctx.fill();

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [engineRef, deck, peaks, duration, playing, bpm, accent, variant]);

  return <canvas ref={canvasRef} className="scroll-wave-canvas" />;
}
