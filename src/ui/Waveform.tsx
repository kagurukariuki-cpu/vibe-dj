import { useEffect, useRef } from 'react';
import type { AudioEngine } from '../engine/AudioEngine';
import type { DeckId } from '../store/deckStore';

interface Props {
  peaks: Float32Array | null;
  duration: number;
  deck: DeckId;
  engineRef: React.RefObject<AudioEngine | null>;
  bpm: number;
  loopStart: number;
  loopEnd: number;
  loopEnabled: boolean;
  zoom: number;
  color?: string;
}

export function Waveform({
  peaks,
  duration,
  deck,
  engineRef,
  bpm,
  loopStart,
  loopEnd,
  loopEnabled,
  zoom,
  color = '#00b8ff',
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);
  const propsRef = useRef({ peaks, duration, bpm, loopStart, loopEnd, loopEnabled, zoom, color });
  propsRef.current = { peaks, duration, bpm, loopStart, loopEnd, loopEnabled, zoom, color };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      const { peaks, duration, bpm, loopStart, loopEnd, loopEnabled, zoom, color } = propsRef.current;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#0a0a12';
      ctx.fillRect(0, 0, w, h);

      const mid = h / 2;
      const playPos = engineRef.current?.getDeckPosition(deck) ?? 0;

      let viewStart = 0;
      let visibleDuration = duration || 1;
      if (zoom > 1 && duration > 0) {
        visibleDuration = duration / zoom;
        viewStart = playPos - visibleDuration / 2;
        viewStart = Math.max(0, Math.min(duration - visibleDuration, viewStart));
      }
      const viewEnd = viewStart + visibleDuration;

      // Loop region
      if (loopEnabled && duration > 0 && loopEnd > loopStart) {
        const ls = Math.max(loopStart, viewStart);
        const le = Math.min(loopEnd, viewEnd);
        if (le > ls) {
          const x1 = ((ls - viewStart) / visibleDuration) * w;
          const x2 = ((le - viewStart) / visibleDuration) * w;
          ctx.fillStyle = 'rgba(34, 217, 125, 0.2)';
          ctx.fillRect(x1, 0, x2 - x1, h);
        }
      }

      // Peaks
      if (!peaks || peaks.length === 0) {
        ctx.fillStyle = '#333';
        ctx.font = '11px system-ui';
        ctx.textAlign = 'center';
        ctx.fillText('NO TRACK', w / 2, mid + 4);
        ctx.textAlign = 'left';
      } else if (duration > 0) {
        const peaksPerSec = peaks.length / duration;
        const startIdx = viewStart * peaksPerSec;
        const visiblePeaks = visibleDuration * peaksPerSec;

        // Gradient bar
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, color);
        grad.addColorStop(0.5, color);
        grad.addColorStop(1, color);
        ctx.fillStyle = grad;
        ctx.globalAlpha = 0.85;

        for (let px = 0; px < w; px++) {
          const peakStart = Math.floor(startIdx + (px / w) * visiblePeaks);
          const peakEnd = Math.max(peakStart + 1, Math.floor(startIdx + ((px + 1) / w) * visiblePeaks));
          let max = 0;
          for (let j = peakStart; j < peakEnd && j < peaks.length; j++) {
            if (j >= 0 && peaks[j] > max) max = peaks[j];
          }
          const bh = max * mid * 0.95;
          ctx.fillRect(px, mid - bh, 1, bh * 2);
        }
        ctx.globalAlpha = 1;
      }

      // Beat markers
      if (bpm > 0 && duration > 0) {
        const beatDur = 60 / bpm;
        const firstBeat = Math.ceil(viewStart / beatDur) * beatDur;
        let beatIdx = Math.round(firstBeat / beatDur);
        for (let b = firstBeat; b <= viewEnd; b += beatDur) {
          const x = ((b - viewStart) / visibleDuration) * w;
          ctx.strokeStyle = beatIdx % 4 === 0
            ? 'rgba(255,255,255,0.25)'
            : 'rgba(255,255,255,0.1)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
          beatIdx++;
        }
      }

      // Playhead
      if (playPos >= viewStart && playPos <= viewEnd && duration > 0) {
        const x = ((playPos - viewStart) / visibleDuration) * w;
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 8;
        ctx.fillRect(x - 1, 0, 2, h);
        ctx.shadowBlur = 0;
      }

      rafRef.current = requestAnimationFrame(draw);
    };

    rafRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafRef.current);
  }, [deck, engineRef]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    const { duration, zoom } = propsRef.current;
    if (!engine || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    const playPos = engine.getDeckPosition(deck);
    let viewStart = 0;
    let visibleDuration = duration;
    if (zoom > 1) {
      visibleDuration = duration / zoom;
      viewStart = Math.max(0, Math.min(duration - visibleDuration, playPos - visibleDuration / 2));
    }
    engine.seekDeck(deck, viewStart + ratio * visibleDuration);
  };

  return (
    <canvas
      ref={canvasRef}
      width={1200}
      height={120}
      onClick={handleClick}
      className="waveform-canvas"
    />
  );
}
