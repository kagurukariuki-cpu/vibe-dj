import { useEffect, useRef } from 'react';
import type { DeckId } from '../store/deckStore';
import type { AudioEngine } from '../engine/AudioEngine';

interface Props {
  engineRef: React.RefObject<AudioEngine | null>;
  deck: DeckId;
  peaks: Float32Array | null;
  duration: number;
  playing: boolean;
  bpm?: number;
  accent?: 'A' | 'B' | 'master';
  onSeek?: (t: number) => void;
}

export function ScrollingWaveform({
  engineRef,
  deck,
  peaks,
  duration,
  playing,
  bpm = 0,
  accent = 'A',
  onSeek,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const draggingRef = useRef(false);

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

      ctx.fillStyle = '#03050b';
      ctx.fillRect(0, 0, w, h);

      const pos = engineRef.current?.getDeckPosition(deck) ?? 0;
      const has = !!peaks && peaks.length > 0 && duration > 0;
      const now = performance.now() / 1000;

      if (!has) {
        const step = 3;
        const shift = (now * 26) % step;
        ctx.fillStyle = accent === 'B' ? 'rgba(255,77,166,0.35)' : 'rgba(255,149,0,0.35)';
        for (let x = -step; x < w + step; x += step) {
          const px = x - shift;
          const wave =
            0.18 +
            0.14 * Math.sin((px + now * 60) * 0.04) +
            0.08 * Math.sin((px - now * 40) * 0.1);
          const bh = Math.max(2, wave * h * 0.85);
          ctx.fillRect(px, mid - bh / 2, 2, bh);
        }
      } else {
        const n = peaks!.length;
        const playX = Math.max(0, Math.min(w, (pos / duration) * w));

        for (let x = 0; x < w; x += 2) {
          const idx = Math.min(n - 1, Math.max(0, Math.floor((x / w) * n)));
          let amp = peaks![idx] || 0;
          if (amp < 0) amp = 0;
          amp = Math.pow(amp, 0.75);
          const bh = Math.max(1.6, amp * h * 0.94);

          const grad = ctx.createLinearGradient(0, mid - bh / 2, 0, mid + bh / 2);
          if (accent === 'B') {
            if (x < playX) {
              grad.addColorStop(0, '#ffd6ea');
              grad.addColorStop(0.5, '#ff1f6b');
              grad.addColorStop(1, '#ffd6ea');
            } else {
              grad.addColorStop(0, 'rgba(255,255,255,0.45)');
              grad.addColorStop(0.5, 'rgba(120,130,160,0.55)');
              grad.addColorStop(1, 'rgba(255,255,255,0.45)');
            }
          } else {
            if (x < playX) {
              grad.addColorStop(0, '#ffe38a');
              grad.addColorStop(0.5, '#ff3b30');
              grad.addColorStop(1, '#ffe38a');
            } else {
              grad.addColorStop(0, 'rgba(255,255,255,0.45)');
              grad.addColorStop(0.5, 'rgba(110,120,150,0.55)');
              grad.addColorStop(1, 'rgba(255,255,255,0.45)');
            }
          }
          ctx.fillStyle = grad;
          ctx.fillRect(x, mid - bh / 2, 2, bh);
        }

        if (bpm > 0) {
          const beatSec = 60 / bpm;
          const totalBeats = duration / beatSec;
          const stepBeats = totalBeats > 220 ? 4 : totalBeats > 90 ? 2 : 1;
          for (let b = 0; b < 4000; b++) {
            const t = b * stepBeats * beatSec;
            if (t > duration) break;
            const x = (t / duration) * w;
            const isBar = (b * stepBeats) % 4 === 0;
            ctx.strokeStyle = isBar ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.07)';
            ctx.lineWidth = isBar ? 1.1 : 0.7;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
          }
        }

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(playX, 0);
        ctx.lineTo(playX, h);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(playX - 4, 0);
        ctx.lineTo(playX + 4, 0);
        ctx.lineTo(playX, 6);
        ctx.closePath();
        ctx.fill();
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [engineRef, deck, peaks, duration, playing, bpm, accent]);

  const seekFromX = (clientX: number) => {
    const c = canvasRef.current;
    if (!c || !onSeek || duration <= 0) return;
    const r = c.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
    onSeek(ratio * duration);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!onSeek || duration <= 0) return;
    e.preventDefault();
    draggingRef.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    seekFromX(e.clientX);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!draggingRef.current) return;
    seekFromX(e.clientX);
  };
  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    draggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {}
  };

  return (
    <canvas
      ref={canvasRef}
      className="scroll-wave-canvas"
      style={{ cursor: onSeek && duration > 0 ? 'pointer' : 'default' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    />
  );
}
