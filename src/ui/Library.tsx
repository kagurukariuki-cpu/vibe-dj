import { useMemo, useRef, useState } from 'react';
import { useLibraryStore, type LibraryTrack } from '../store/libraryStore';
import { usePlaylistStore } from '../store/playlistStore';
import type { DeckId } from '../store/deckStore';

interface Props {
  onLoad: (track: LibraryTrack, deck: DeckId) => void;
}

export function Library({ onLoad }: Props) {
  const tracks = useLibraryStore((s) => s.tracks);
  const addFiles = useLibraryStore((s) => s.addFiles);
  const clear = useLibraryStore((s) => s.clear);
  const addToQueue = usePlaylistStore((s) => s.addToQueue);
  const [search, setSearch] = useState('');
  const folderInputRef = useRef<HTMLInputElement>(null);
  const filesInputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(
    () => tracks.filter((t) => t.name.toLowerCase().includes(search.toLowerCase())),
    [tracks, search]
  );

  return (
    <div className="library">
      <div className="library-controls">
        <input
          ref={folderInputRef}
          type="file"
          multiple
          // @ts-expect-error webkitdirectory is non-standard
          webkitdirectory=""
          style={{ display: 'none' }}
          onChange={(e) => {
            if (e.target.files) addFiles(Array.from(e.target.files));
            e.target.value = '';
          }}
        />
        <input
          ref={filesInputRef}
          type="file"
          multiple
          accept="audio/*"
          style={{ display: 'none' }}
          onChange={(e) => {
            if (e.target.files) addFiles(Array.from(e.target.files));
            e.target.value = '';
          }}
        />
        <button onClick={() => folderInputRef.current?.click()}>Add Folder</button>
        <button onClick={() => filesInputRef.current?.click()}>Add Files</button>
        <input
          className="search"
          type="text"
          placeholder="Search…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <span className="count">
          {filtered.length} / {tracks.length}
        </span>
        {tracks.length > 0 && (
          <button className="danger" onClick={clear}>
            Clear
          </button>
        )}
      </div>
      <div className="track-list">
        {filtered.length === 0 && (
          <div className="empty">
            {tracks.length === 0
              ? 'No tracks. Click "Add Folder" or "Add Files".'
              : 'No tracks match your search.'}
          </div>
        )}
        {filtered.map((track) => (
          <div key={track.id} className="track-row">
            <span className="track-name" title={track.name}>
              {track.name}
            </span>
            <span className="track-bpm">
              {track.bpm ? `${track.bpm.toFixed(0)} BPM` : '—'}
            </span>
            <button onClick={() => onLoad(track, 'A')}>→ A</button>
            <button onClick={() => onLoad(track, 'B')}>→ B</button>
            <button onClick={() => addToQueue(track)} title="Add to queue">+Q</button>
          </div>
        ))}
      </div>
    </div>
  );
}
