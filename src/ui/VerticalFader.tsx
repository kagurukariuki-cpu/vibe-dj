import { useRef } from 'react';

interface Props {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  deck: 'A' | 'B';
  label?: string;
  className?: string;
}

export function VerticalFader({
  value,
  min,
  max,
  step = 0.01,
  onChange,
  deck,
  label,
  className = '',
}: Props) {
  const railRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const clamped = Math.max(min, Math.min(max, value));
  const pct = ((clamped - min) / (max - min)) * 100;

  const setFromPointer = (clientY: number) => {
    const rail = railRef.current;
    if (!rail) return;
    const rect = rail.getBoundingClientRect();
    if (rect.height <= 0) return;
    const pctFromTop = (clientY - rect.top) / rect.height;
    const pctFromBottom = 1 - pctFromTop;
    const clampedPct = Math.max(0, Math.min(1, pctFromBottom));
    const raw = min + clampedPct * (max - min);
    const snapped = Math.round(raw / step) * step;
    onChange(Math.max(min, Math.min(max, snapped)));
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    draggingRef.current = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setFromPointer(e.clientY);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    setFromPointer(e.clientY);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      onChange(Math.min(max, clamped + step));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      onChange(Math.max(min, clamped - step));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onChange(max);
    } else if (e.key === 'End') {
      e.preventDefault();
      onChange(min);
    }
  };

  return (
    <div
      ref={railRef}
      className={`vfader ${className}`}
      data-deck={deck}
      role="slider"
      tabIndex={0}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Math.round(clamped * 100) / 100}
      aria-label={label ?? `Deck ${deck} fader`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
    >
      <div className="vfader-fill" style={{ height: `${pct}%` }} />
      <div className="vfader-ticks" aria-hidden="true" />
      <div className="vfader-thumb" style={{ bottom: `calc(${pct}% - 9px)` }} />
    </div>
  );
}
