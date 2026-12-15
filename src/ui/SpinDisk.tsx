import { useEffect, useId, useMemo, useState } from 'react';

interface Props {
  position: number;
  playing: boolean;
  size?: number;
  onTogglePlay?: () => void;
  onScrub?: (position: number) => void;
  label?: string;
  duration?: number;
}

const RPM = 33.33;
const DEG_PER_SEC = RPM * 6;

export function SpinDisk({
  position,
  playing,
  size = 260,
  onTogglePlay,
  onScrub,
  label = 'A',
  duration = 0,
}: Props) {
  const uid = useId().replace(/:/g, '');
  const vinylId = `vinyl-${uid}`;
  const centerId = `center-${uid}`;
  const ringId = `ring-${uid}`;
  const glowId = `glow-${uid}`;

  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const t = () => {
      setTick((x) => x + 1);
      raf = requestAnimationFrame(t);
    };
    raf = requestAnimationFrame(t);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const angle = useMemo(() => {
    if (position > 0) return (position * DEG_PER_SEC) % 360;
    if (playing) return ((performance.now() / 1000) * DEG_PER_SEC) % 360;
    return 0;
  }, [position, playing, tick]);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!onScrub || duration <= 0) return;
    e.preventDefault();
    const startX = e.clientX;
    const startPos = position;
    const el = e.currentTarget;
    el.setPointerCapture?.(e.pointerId);
    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const next = Math.max(
        0,
        Math.min(duration, startPos + (dx / 240) * Math.max(duration * 0.2, 10))
      );
      onScrub(next);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <svg
      className={`platter ${onTogglePlay ? 'clickable' : ''} ${playing ? 'spinning' : ''}`}
      viewBox="-120 -120 240 240"
      width={size}
      height={size}
      onClick={onTogglePlay}
      onPointerDown={handlePointerDown}
    >
      <defs>
        <radialGradient id={vinylId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#171923" />
          <stop offset="55%" stopColor="#0b0d14" />
          <stop offset="100%" stopColor="#020306" />
        </radialGradient>
        <radialGradient id={centerId} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#8b3dff" />
          <stop offset="55%" stopColor="#4c1d95" />
          <stop offset="100%" stopColor="#1e1b4b" />
        </radialGradient>
        <linearGradient id={ringId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f472b6" />
          <stop offset="50%" stopColor="#a855f7" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
        <filter id={glowId} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Outer shadow */}
      <circle cx="4" cy="8" r="116" fill="rgba(0,0,0,0.75)" />

      {/* Outer metallic bezel with tick ring like reference hardware */}
      <circle r="115" fill="#0c0e16" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />

      {/* Tick marks around perimeter */}
      {Array.from({ length: 60 }).map((_, i) => {
        const a = (i / 60) * Math.PI * 2;
        const major = i % 5 === 0;
        const r1 = major ? 102 : 106;
        const r2 = 113;
        return (
          <line
            key={i}
            x1={Math.cos(a) * r1}
            y1={Math.sin(a) * r1}
            x2={Math.cos(a) * r2}
            y2={Math.sin(a) * r2}
            stroke={major ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.16)'}
            strokeWidth={major ? 1.6 : 0.9}
          />
        );
      })}

      {/* Glowing accent arc (like reference purple/pink ring) */}
      <circle
        r="99"
        fill="none"
        stroke={`url(#${ringId})`}
        strokeWidth="4"
        strokeDasharray="150 48"
        strokeLinecap="round"
        filter={`url(#${glowId})`}
        opacity="0.95"
      />
      <circle
        r="96"
        fill="none"
        stroke="rgba(255,255,255,0.12)"
        strokeWidth="1.5"
      />

      {/* Rotating vinyl disc + strobe dots */}
      <g style={{ transform: `rotate(${angle}deg)`, transformOrigin: 'center' }}>
        <circle r="94" fill={`url(#${vinylId})`} />

        {/* Vinyl grooves */}
        {Array.from({ length: 9 }).map((_, i) => (
          <circle
            key={i}
            r={86 - i * 5.4}
            fill="none"
            stroke="rgba(255,255,255,0.045)"
            strokeWidth="1.1"
          />
        ))}

        {/* Strobe dots */}
        {Array.from({ length: 16 }).map((_, i) => {
          const a = (i / 16) * Math.PI * 2;
          return (
            <circle
              key={i}
              cx={Math.cos(a) * 86}
              cy={Math.sin(a) * 86}
              r={i % 4 === 0 ? 2.2 : 1.3}
              fill={i % 4 === 0 ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.2)'}
            />
          );
        })}

        {/* Inner circular ring */}
        <circle r="62" fill="#0d1018" stroke="rgba(255,255,255,0.1)" strokeWidth="1" />

        {/* Center glowing button with '+' like reference image */}
        <circle r="44" fill={`url(#${centerId})`} stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />
        <circle r="37" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
        <text
          x="0"
          y="4"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="24"
          fontWeight="300"
          opacity="0.9"
        >
          +
        </text>
        <text
          x="0"
          y="21"
          textAnchor="middle"
          fill="rgba(255,255,255,0.75)"
          fontSize="7.5"
          fontWeight="900"
          letterSpacing="1.5"
        >
          DECK {label}
        </text>
      </g>

      {/* Fixed top position triangle */}
      <polygon points="0,-117 5,-107 -5,-107" fill="#ffffff" opacity="0.85" />
    </svg>
  );
}
