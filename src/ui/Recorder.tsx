import { useRef } from 'react';
import { Recorder as RecorderEngine } from '../engine/recorder';
import type { AudioEngine } from '../engine/AudioEngine';
import { useDeckStore } from '../store/deckStore';

interface Props {
  engineRef: React.RefObject<AudioEngine | null>;
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Recorder({ engineRef }: Props) {
  const recording = useDeckStore((s) => s.recording);
  const setRecording = useDeckStore((s) => s.setRecording);
  const recorderRef = useRef<RecorderEngine | null>(null);

  const hasCapture = useDeckStore(
    (s) => s.decks.A.sourceKind === 'capture' || s.decks.B.sourceKind === 'capture'
  );

  const toggle = async () => {
    const engine = engineRef.current;
    if (!engine) return;

    if (!recording) {
      if (hasCapture) {
        alert('Cannot record while a live capture source is active. Unload the capture deck first.');
        return;
      }
      if (!recorderRef.current) {
        // Tap analyserNode so master FX (echo/reverb) is captured in the WAV
        recorderRef.current = new RecorderEngine(engine.context, engine.analyserNode);
      }
      await recorderRef.current.start();
      setRecording(true);
    } else {
      const rec = recorderRef.current;
      if (!rec) return;
      try {
        const result = await rec.stop();
        downloadBlob(result.blob, result.filename);
      } catch (err) {
        console.error('Stop recording failed:', err);
      }
      setRecording(false);
    }
  };

  return (
    <div className="recorder">
      <button
        onClick={toggle}
        className={recording ? 'recording' : ''}
        disabled={!recording && hasCapture}
        title={hasCapture ? 'Disabled during live capture' : 'Record master output'}
      >
        {recording ? '⏹ Stop & Download' : '⏺ Record Master'}
      </button>
      {recording && <span className="rec-indicator">● REC</span>}
    </div>
  );
}
