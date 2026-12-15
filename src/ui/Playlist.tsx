import { usePlaylistStore } from '../store/playlistStore';
import type { LibraryTrack } from '../store/libraryStore';
import type { DeckId } from '../store/deckStore';

interface Props {
  onLoad: (track: LibraryTrack, deck: DeckId) => void;
}

export function Playlist({ onLoad }: Props) {
  const queue = usePlaylistStore((s) => s.queue);
  const currentIndex = usePlaylistStore((s) => s.currentIndex);
  const autoAdvance = usePlaylistStore((s) => s.autoAdvance);
  const setAutoAdvance = usePlaylistStore((s) => s.setAutoAdvance);
  const removeFromQueue = usePlaylistStore((s) => s.removeFromQueue);
  const next = usePlaylistStore((s) => s.next);
  const clear = usePlaylistStore((s) => s.clear);

  const playNext = () => {
    const track = next();
    if (track) onLoad(track, 'A');
  };

  return (
    <div className="playlist">
      <div className="playlist-header">
        <h3>Queue</h3>
        <label>
          <input
            type="checkbox"
            checked={autoAdvance}
            onChange={(e) => setAutoAdvance(e.target.checked)}
          />
          Auto-advance
        </label>
        <button onClick={playNext} disabled={queue.length === 0}>
          Next →
        </button>
        <button onClick={clear} disabled={queue.length === 0}>
          Clear
        </button>
      </div>
      <div className="playlist-list">
        {queue.length === 0 && <div className="empty">Queue is empty</div>}
        {queue.map((track, i) => (
          <div key={track.id} className={`playlist-row ${i === currentIndex ? 'current' : ''}`}>
            <span className="index">{i + 1}</span>
            <span className="name">{track.name}</span>
            <button onClick={() => onLoad(track, 'A')}>→ A</button>
            <button onClick={() => onLoad(track, 'B')}>→ B</button>
            <button className="danger" onClick={() => removeFromQueue(track.id)}>×</button>
          </div>
        ))}
      </div>
    </div>
  );
}
