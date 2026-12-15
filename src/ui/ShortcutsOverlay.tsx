import { useEffect } from 'react';

export function ShortcutsOverlay({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const rows: [string, string][] = [
    ['Space', 'Deck A play / pause'],
    ['Enter', 'Deck B play / pause'],
    ['L', 'Deck A loop toggle'],
    ['Shift + L', 'Deck B loop toggle'],
    ['1 – 8', 'Deck A cues / pads'],
    ['Shift + 1 – 8', 'Deck B cues / pads'],
    ['?', 'Toggle this help'],
    ['Esc', 'Close overlay'],
    ['Drag platter', 'Scrub position'],
    ['Click waveform', 'Seek position'],
    ['Wheel on knob', 'Fine-tune value'],
    ['Double-click knob', 'Reset to default'],
    ['Shift-click cue pad', 'Overwrite cue'],
    ['Right-click cue pad', 'Clear cue'],
  ];

  return (
    <div className="shortcuts-overlay" onClick={onClose}>
      <div className="shortcuts-card" onClick={(e) => e.stopPropagation()}>
        <div className="shortcuts-title">KEYBOARD &amp; CONTROLS</div>
        <div className="shortcuts-grid">
          {rows.map(([k, v]) => (
            <div key={k} className="shortcuts-row">
              <kbd>{k}</kbd>
              <span>{v}</span>
            </div>
          ))}
        </div>
        <div className="shortcuts-hint">Press Esc or click outside to close</div>
      </div>
    </div>
  );
}
