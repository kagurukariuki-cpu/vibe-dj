import { useEffect, useRef } from 'react';
import type { AudioEngine } from '../engine/AudioEngine';
import type { DeckId } from '../store/deckStore';

interface Props {
  peaks: Float32Array | null;
  duration: number;
  deck: DeckId;
  engineRef: React.RefObject<AudioEngine | null>;
}

export function Waveform({ peaks, duration, deck, engineRef }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);
  const peaksRef = useRef(peaks);
  const durationRef = useRef(duration);
  peaksRef.current = peaks;
  durationRef.current = duration;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#1a1a2e';
      ctx.fillRect(0, 0, w, h);

      const p = peaksRef.current;
      const mid = h / 2;

      if (!p || p.length === 0) {
        ctx.fillStyle = '#666';
        ctx.font = '12px sans-serif';
        ctx.fillText('No track loaded', 10, mid + 4);
      } else {
        const barW = w / p.length;
        ctx.fillStyle = '#4a9eff';
        for (let i = 0; i < p.length; i++) {
          const bh = p[i] * mid;
          ctx.fillRect(i * barW, mid - bh, Math.max(barW - 0.5, 1), bh * 2);
        }
      }

      const dur = durationRef.current || 1;
      const pos = engineRef.current?.getDeckPosition(deck) ?? 0;
      const x = (pos / dur) * w;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 1, 0, 2, h);

      rafRef.current = requestAnimationFrame(draw);
    };

    rafRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafRef.current);
  }, [deck, engineRef]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    const dur = durationRef.current;
    if (!engine || !dur) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = (e.clientX - rect.left) / rect.width;
    engine.seekDeck(deck, ratio * dur);
  };

  return (
    <canvas
      ref={canvasRef}
      width={600}
      height={80}
      onClick={handleClick}
      style={{
        width: '100%',
        height: 80,
        borderRadius: 4,
        cursor: 'pointer',
        display: 'block',
        marginBottom: 8,
      }}
    />
  );
}
