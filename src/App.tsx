import { useEffect, useRef } from 'react';
import { AudioEngine } from './engine/AudioEngine';
import { FileSource } from './engine/sources/FileSource';
import { computePeaks } from './engine/peaks';
import { analyzeBpm } from './engine/analyzer';
import { bus } from './engine/ControlBus';
import { Deck } from './ui/Deck';
import { Mixer } from './ui/Mixer';
import { useDeckStore, type DeckId } from './store/deckStore';
import './App.css';

function App() {
  const engineRef = useRef<AudioEngine | null>(null);
  const setDeck = useDeckStore((s) => s.setDeck);

  useEffect(() => {
    const engine = new AudioEngine();
    engineRef.current = engine;
    return () => engine.context.close();
  }, []);

  const loadDemo = async (deck: DeckId) => {
    const engine = engineRef.current;
    if (!engine) return;

    const res = await fetch('/demo.mp3');
    const arrayBuffer = await res.arrayBuffer();
    const buffer = await engine.context.decodeAudioData(arrayBuffer);
    const source = new FileSource(engine.context, buffer);
    engine.loadSource(deck, source);

    const peaks = computePeaks(buffer);
    setDeck(deck, {
      peaks,
      duration: buffer.duration,
      playing: false,
      sourceKind: 'file',
      cues: Array(8).fill(null),
      loopEnabled: false,
      loopStart: 0,
      loopEnd: 0,
      tempo: 1,
    });

    const result = await analyzeBpm(buffer);
    setDeck(deck, { bpm: result.bpm });
  };

  // keyboard shortcuts
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();
      const store = useDeckStore.getState();

      if (key === ' ') {
        e.preventDefault();
        const deck: DeckId = 'A';
        const next = !store.decks[deck].playing;
        store.setDeck(deck, { playing: next });
        bus.emit(next ? 'deck.play' : 'deck.pause', { deck });
      } else if (key === 'enter') {
        e.preventDefault();
        const deck: DeckId = 'B';
        const next = !store.decks[deck].playing;
        store.setDeck(deck, { playing: next });
        bus.emit(next ? 'deck.play' : 'deck.pause', { deck });
      } else if (key === 'l' || key === 'l'.toUpperCase()) {
        const deck: DeckId = e.shiftKey ? 'B' : 'A';
        const next = !store.decks[deck].loopEnabled;
        store.setDeck(deck, { loopEnabled: next });
        bus.emit('deck.loop.enabled', { deck, enabled: next });
      } else if (key >= '1' && key <= '8') {
        const idx = parseInt(key, 10) - 1;
        const deck: DeckId = e.shiftKey ? 'B' : 'A';
        const cue = store.decks[deck].cues[idx];
        if (cue !== null) engineRef.current?.seekDeck(deck, cue);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  return (
    <div className="app">
      <h1>Vibe DJ</h1>
      <div className="decks">
        <Deck deck="A" label="A" engineRef={engineRef} otherDeck="B" />
        <Deck deck="B" label="B" engineRef={engineRef} otherDeck="A" />
      </div>
      <Mixer />
      <div className="loaders">
        <button onClick={() => loadDemo('A')}>Load Demo → Deck A</button>
        <button onClick={() => loadDemo('B')}>Load Demo → Deck B</button>
      </div>
      <div className="shortcuts">
        <small>Space: play/pause A · Enter: play/pause B · 1–8: jump cue A · Shift+1–8: jump cue B · L: loop A · Shift+L: loop B</small>
      </div>
    </div>
  );
}

export default App;
