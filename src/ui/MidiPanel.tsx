import { useEffect, useRef, useState } from 'react';
import { MidiManager } from '../engine/midi';

export function MidiPanel() {
  const managerRef = useRef<MidiManager | null>(null);
  const [ready, setReady] = useState(false);
  const [inputs, setInputs] = useState<string[]>([]);

  useEffect(() => {
    const m = new MidiManager();
    managerRef.current = m;
    m.init().then((ok) => {
      setReady(ok);
      if (ok) setInputs(m.listInputs());
    });
    return () => m.dispose();
  }, []);

  return (
    <div className="midi-panel">
      <span className="label">MIDI:</span>
      {!ready && <span className="muted">Not available in this browser</span>}
      {ready && inputs.length === 0 && <span className="muted">No devices connected</span>}
      {ready && inputs.length > 0 && (
        <span className="midi-devices">{inputs.join(', ')}</span>
      )}
    </div>
  );
}
