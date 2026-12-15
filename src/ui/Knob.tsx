import { useEffect, useRef } from 'react';

interface KnobProps {
  value: number;
  min: number;
  max: number;
  defaultValue?: number;
  label: string;
  formatValue?: (v: number) => string;
  onChange: (v: number) => void;
  disabled?: boolean;
  title?: string;
}

function polar(r: number, deg: number): [number, number] {
  const a = ((deg - 90) * Math.PI) / 180;
  return [r * Math.cos(a), r * Math.sin(a)];
}

function arcPath(from: number, to: number, r: number): string {
  const [x1, y1] = polar(r, from);
  const [x2, y2] = polar(r, to);
  const large = Math.abs(to - from) > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export function Knob({
  value,
  min,
  max,
  defaultValue,
  label,
  formatValue,
  onChange,
  disabled = false,
  title,
}: KnobProps) {
  const dragRef = useRef({ active: false, startY: 0, startValue: 0 });
  const svgRef = useRef<SVGSVGElement>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  const percent = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const angle = -135 + percent * 270;
  const bipolar = min < 0 && max > 0;
  const nearCenter = bipolar && Math.abs(percent - 0.5) < 0.02;

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (disabled) return;
    e.preventDefault();
    dragRef.current = { active: true, startY: e.clientY, startValue: value };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.active) return;
    const dy = dragRef.current.startY - e.clientY;
    const range = max - min;
    const delta = (dy / 150) * range;
    const next = Math.max(min, Math.min(max, dragRef.current.startValue + delta));
    onChange(next);
  };

  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    dragRef.current.active = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  };

  const onDoubleClick = () => {
    if (disabled || defaultValue === undefined) return;
    onChange(defaultValue);
  };

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (disabled) return;
      e.preventDefault();
      const dir = e.deltaY > 0 ? -1 : 1;
      const stepSize = (max - min) / 64;
      const next = Math.max(min, Math.min(max, valueRef.current + dir * stepSize));
      onChange(next);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [disabled, min, max, onChange]);

  const displayValue = formatValue
    ? formatValue(value)
    : `${value > 0 ? '+' : ''}${value.toFixed(0)}`;

  return (
    <div
      className="knob-group"
      onDoubleClick={onDoubleClick}
      title={title ?? `${label}: ${displayValue}${defaultValue !== undefined ? ' — double-click reset · wheel fine-tune' : ''}`}
    >
      <svg
        ref={svgRef}
        className={`knob ${disabled ? 'disabled' : ''}`}
        viewBox="-50 -50 100 100"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
      >
        <circle className="knob-dial" r="46" />
        <path className="knob-arc-track" d={arcPath(-135, 135, 41)} />
        {angle > -134.5 && (
          <path className="knob-arc-value" d={arcPath(-135, angle, 41)} />
        )}
        {bipolar && (
          <circle
            cx={0}
            cy={-41}
            r={nearCenter ? 2.6 : 1.7}
            className="knob-detent"
            opacity={nearCenter ? 1 : 0.55}
          />
        )}
        <line
          className="knob-indicator"
          x1="0"
          y1="-34"
          x2="0"
          y2="-14"
          style={{ transform: `rotate(${angle}deg)`, transformOrigin: '0 0' }}
        />
        <circle className="knob-cap" r="13" />
      </svg>
      <div className="knob-label">{label}</div>
      <div className="knob-value">{displayValue}</div>
    </div>
  );
}
