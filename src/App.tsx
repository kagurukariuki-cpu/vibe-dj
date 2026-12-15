import { useEffect, useRef } from 'react';
import { AudioEngine } from './engine/AudioEngine';
import { FileSource } from './engine/sources/FileSource';
import { computePeaks } from './engine/peaks';
import { Deck } from './ui/Deck';
import { Mixer } from './ui/Mixer';
import { useDeckStore } from './store/deckStore';
import './App.css';

function App() {
  const engineRef = useRef<AudioEngine | null>(null);
  const setDeck = useDeckStore((s) => s.setDeck);

  useEffect(() => {
    const engine = new AudioEngine();
    engineRef.current = engine;
    return () => engine.context.close();
  }, []);

  const loadDemo = async (deck: 'A' | 'B') => {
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
    });
  };

  return (
    <div className="app">
      <h1>Vibe DJ</h1>
      <div className="decks">
        <Deck deck="A" label="A" engineRef={engineRef} />
        <Deck deck="B" label="B" engineRef={engineRef} />
      </div>
      <Mixer />
      <div className="loaders">
        <button onClick={() => loadDemo('A')}>Load Demo → Deck A</button>
        <button onClick={() => loadDemo('B')}>Load Demo → Deck B</button>
      </div>
    </div>
  );
}

export default App;
