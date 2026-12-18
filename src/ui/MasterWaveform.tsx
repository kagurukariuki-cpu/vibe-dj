import { useDeckStore, type DeckId } from '../store/deckStore';
import { ScrollingWaveform } from './ScrollingWaveform';
import type { AudioEngine } from '../engine/AudioEngine';

interface Props {
  engineRef: React.RefObject<AudioEngine | null>;
}

function parseFingerprintTitle(fp: string | null): string {
  if (!fp) return '';
  if (fp.startsWith('youtube:')) {
    const body = fp.slice('youtube:'.length);
    const idx = body.lastIndexOf('|');
    return idx > 0 ? body.slice(0, idx) : body;
  }
  return fp;
}

function Row({ deck, engineRef }: { deck: DeckId; engineRef: React.RefObject<AudioEngine | null> }) {
  const d = useDeckStore((s) => s.decks[deck]);
  const masterDeck = useDeckStore((s) => s.masterDeck);
  const title = parseFingerprintTitle(d.fingerprint) || (d.youtubeVideoId ? `YouTube (${d.youtubeVideoId})` : '');

  return (
    <div
      className={`mw-row ${masterDeck === deck ? 'master' : ''} ${d.playing ? 'playing' : ''} acc-${deck}`}
      data-deck={deck}
    >
      <ScrollingWaveform
        engineRef={engineRef}
        deck={deck}
        peaks={d.peaks}
        duration={d.duration}
        playing={d.playing}
        bpm={d.bpm}
        accent={deck}
        onSeek={(t) => engineRef.current?.seekDeck(deck, t)}
      />
      <div className="mw-row-overlay">
        <span className="mw-tag">{deck}</span>
        <span className="mw-title">{title || `DECK ${deck}`}</span>
        <span className="mw-row-bpm">{d.bpm ? `${d.bpm.toFixed(1)} BPM` : '-- BPM'}</span>
      </div>
    </div>
  );
}

export function MasterWaveform({ engineRef }: Props) {
  return (
    <div className="master-waveform-strip dual">
      <Row deck="A" engineRef={engineRef} />
      <Row deck="B" engineRef={engineRef} />
    </div>
  );
}
