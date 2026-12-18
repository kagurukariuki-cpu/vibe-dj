import { useEffect, useId, useRef } from 'react';

interface Props {
  position: number;
  playing: boolean;
  size?: number;
  onTogglePlay?: () => void;
  onScrub?: (position: number) => void;
  label?: string;
  duration?: number;
  artwork?: string | null;
}

const RPM = 33.33;
const DEG_PER_SEC = RPM * 6; // 33.33 RPM ≈ 200°/s

export function SpinDisk({
  position,
  playing,
  size = 260,
  onTogglePlay,
  onScrub,
  label = 'A',
  duration = 0,
  artwork = null,
}: Props) {
  const uid = useId().replace(/:/g, '');
  const vinylId = `vinyl-${uid}`;
  const centerId = `center-${uid}`;
  const ringId = `ring-${uid}`;
  const glowId = `glow-${uid}`;
  const artClip = `artclip-${uid}`;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const rotorRef = useRef<SVGGElement | null>(null);
  const angleRef = useRef(0);
  const prevPosRef = useRef(typeof position === 'number' && isFinite(position) ? position : 0);
  const holdingRef = useRef(false);

  const dragRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    startPos: 0,
    startAngle: 0,
    lastPointerAngle: 0,
    totalDelta: 0,
    moved: false,
    downAt: 0,
  });

  const applyRotation = () => {
    const el = rotorRef.current;
    if (el) el.style.transform = `rotate(${angleRef.current}deg)`;
  };

  useEffect(() => {
    const pos = typeof position === 'number' && isFinite(position) ? position : 0;

    if (holdingRef.current) {
      prevPosRef.current = pos;
      return;
    }

    const prev = prevPosRef.current;
    const delta = pos - prev;
    prevPosRef.current = pos;

    if (delta === 0 || !isFinite(delta)) {
      applyRotation();
      return;
    }

    if (Math.abs(delta) < 0.75) {
      angleRef.current += delta * DEG_PER_SEC;
    } else {
      angleRef.current = (pos * DEG_PER_SEC) % 360;
    }

    applyRotation();
  }, [position]);

  useEffect(() => {
    applyRotation();
  }, [artwork, label]);

  const pointerAngle = (clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const el = e.currentTarget;
    el.setPointerCapture?.(e.pointerId);

    holdingRef.current = true;
    const pos = typeof position === 'number' && isFinite(position) ? position : 0;
    const pa = pointerAngle(e.clientX, e.clientY);

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      startPos: pos,
      startAngle: angleRef.current,
      lastPointerAngle: pa,
      totalDelta: 0,
      moved: false,
      downAt: performance.now(),
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;

    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.hypot(dx, dy) > 5) d.moved = true;

    let deltaAng = 0;
    const rect = svgRef.current?.getBoundingClientRect();
    if (rect) {
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const radius = Math.hypot(e.clientX - cx, e.clientY - cy);
      const stepX = e.clientX - d.lastX;
      d.lastX = e.clientX;

      if (radius > rect.width * 0.12) {
        const pa = pointerAngle(e.clientX, e.clientY);
        let step = pa - d.lastPointerAngle;
        if (step > 180) step -= 360;
        if (step < -180) step += 360;
        deltaAng = step;
        d.lastPointerAngle = pa;
      } else {
        deltaAng = stepX * 1.5;
      }
    }

    d.totalDelta += deltaAng;
    angleRef.current = d.startAngle + d.totalDelta;
    applyRotation();

    if (onScrub && duration > 0) {
      const nextPos = Math.max(
        0,
        Math.min(duration, d.startPos + d.totalDelta / DEG_PER_SEC)
      );
      onScrub(nextPos);
    }
  };

  const endDrag = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    if (!d.active || d.pointerId !== e.pointerId) return;

    d.active = false;
    holdingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {}

    const elapsed = performance.now() - d.downAt;
    if (!d.moved && elapsed < 400) {
      onTogglePlay?.();
    } else {
      const pos = typeof position === 'number' && isFinite(position) ? position : 0;
      prevPosRef.current = pos;
    }
  };

  return (
    <svg
      ref={svgRef}
      className={`platter ${onTogglePlay ? 'clickable' : ''} ${playing ? 'spinning' : ''}`}
      viewBox="-120 -120 240 240"
      width={size}
      height={size}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onContextMenu={(e) => e.preventDefault()}
    >
      <defs>
        <radialGradient id={vinylId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#171923" />
          <stop offset="55%" stopColor="#0b0d14" />
          <stop offset="100%" stopColor="#020306" />
        </radialGradient>
        <radialGradient id={centerId} cx="50%" cy="45%" r="55%">
          <stop offset="0%" style={{ stopColor: 'var(--deck-color, #8b3dff)' }} />
          <stop offset="55%" style={{ stopColor: 'var(--deck-color-2, #4c1d95)' }} />
          <stop offset="100%" stopColor="#0a0a14" />
        </radialGradient>
        <linearGradient id={ringId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style={{ stopColor: 'var(--deck-color, #f472b6)' }} />
          <stop offset="50%" style={{ stopColor: 'var(--deck-color-2, #a855f7)' }} />
          <stop offset="100%" style={{ stopColor: 'var(--deck-color-3, #38bdf8)' }} />
        </linearGradient>
        <filter id={glowId} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <clipPath id={artClip}>
          <circle r="34" />
        </clipPath>
      </defs>

      <circle cx="4" cy="8" r="116" fill="rgba(0,0,0,0.75)" />
      <circle r="115" fill="#0c0e16" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />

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
      <circle r="96" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />

      <g
        ref={rotorRef}
        className="platter-rotor"
        style={{ transformOrigin: 'center' }}
      >
        <circle r="94" fill={`url(#${vinylId})`} />

        {Array.from({ length: 9 }).map((_, i) => (
          <circle
            key={i}
            r={86 - i * 5.4}
            fill="none"
            stroke="rgba(255,255,255,0.045)"
            strokeWidth="1.1"
          />
        ))}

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

        <circle r="62" fill="#0d1018" stroke="rgba(255,255,255,0.1)" strokeWidth="1" />

        {artwork ? (
          <>
            <circle r="44" fill="#0b0d14" stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />
            <image
              href={artwork}
              x="-34"
              y="-34"
              width="68"
              height="68"
              preserveAspectRatio="xMidYMid slice"
              clipPath={`url(#${artClip})`}
            />
            <circle r="34" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" />
            <circle r="6.5" fill="#0a0a0d" />
            <circle r="2.4" fill="#000" />
          </>
        ) : (
          <>
            <circle r="44" fill={`url(#${centerId})`} stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />
            <circle r="37" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />
            <text x="0" y="4" textAnchor="middle" fill="#ffffff" fontSize="24" fontWeight="300" opacity="0.9">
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
          </>
        )}
      </g>

      <polygon points="0,-117 5,-107 -5,-107" fill="#ffffff" opacity="0.85" />
    </svg>
  );
}
