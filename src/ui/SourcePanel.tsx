import { useSourceStore, type SourceMode } from '../store/sourceStore';
import { Library } from './Library';
import { YouTubeSearch } from './YouTubeSearch';
import type { LibraryTrack } from '../store/libraryStore';
import type { DeckId } from '../store/deckStore';
import type { AudioEngine } from '../engine/AudioEngine';

interface Props {
  onLoad: (track: LibraryTrack, deck: DeckId, autoPlay?: boolean) => void | Promise<void>;
  engineRef: React.RefObject<AudioEngine | null>;
}

const SOURCES: { id: SourceMode; label: string }[] = [
  { id: 'local', label: 'LOCAL' },
  { id: 'youtube', label: 'YOUTUBE' },
  { id: 'cloud', label: 'CLOUD' },
];

export function SourcePanel({ onLoad, engineRef }: Props) {
  const mode = useSourceStore((s) => s.mode);
  const setMode = useSourceStore((s) => s.setMode);

  return (
    <div className="source-panel">
      <div className="source-tabs">
        {SOURCES.map((s) => (
          <button
            key={s.id}
            className={`source-tab ${mode === s.id ? 'active' : ''}`}
            onClick={() => setMode(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className={`source-body ${mode === 'youtube' ? 'youtube-mode' : ''}`}>
        {mode === 'local' && <Library onLoad={onLoad} />}

        {mode === 'youtube' && (
          <div className="source-youtube">
            <YouTubeSearch engineRef={engineRef} />
          </div>
        )}

        {mode === 'cloud' && (
          <div className="source-hint">
            <div className="source-hint-title">CLOUD SOURCE</div>
            <p>Cloud library not connected yet. Use Local or YouTube.</p>
          </div>
        )}
      </div>
    </div>
  );
}
