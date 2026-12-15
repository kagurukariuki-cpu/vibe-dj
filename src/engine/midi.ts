import { bus } from './ControlBus';
import { useDeckStore, type DeckId } from '../store/deckStore';

type MidiHandler = (data: Uint8Array) => void;

export class MidiManager {
  private access: MIDIAccess | null = null;
  private handlers = new Map<string, MidiHandler>();
  private enabled = false;

  async init(): Promise<boolean> {
    if (!navigator.requestMIDIAccess) return false;
    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false });
      this.access.inputs.forEach((input) => this.attach(input));
      this.access.onstatechange = () => {
        this.access?.inputs.forEach((input) => this.attach(input));
      };
      this.enabled = true;
      return true;
    } catch {
      return false;
    }
  }

  isEnabled() { return this.enabled; }

  listInputs(): string[] {
    const names: string[] = [];
    this.access?.inputs.forEach((i) => names.push(i.name ?? 'unknown'));
    return names;
  }

  private attach(input: MIDIInput) {
    if (this.handlers.has(input.id)) return;
    const handler: MidiHandler = (data) => this.handle(data);
    input.onmidimessage = (e) => {
      if (e.data) handler(e.data);
    };
    this.handlers.set(input.id, handler);
  }

  private handle(data: Uint8Array) {
    const status = data[0] & 0xf0;
    const channel = data[0] & 0x0f;
    const d1 = data[1];
    const d2 = data[2];
    const store = useDeckStore.getState();

    // Note On / Off
    if (status === 0x90 && d2 > 0) {
      // map note numbers to cues on deck A (notes 36-43) and B (44-51)
      if (d1 >= 36 && d1 <= 43) {
        const idx = d1 - 36;
        const cue = store.decks.A.cues[idx];
        if (cue !== null) bus.emit('midi.cue', { deck: 'A', index: idx, time: cue });
      } else if (d1 >= 44 && d1 <= 51) {
        const idx = d1 - 44;
        const cue = store.decks.B.cues[idx];
        if (cue !== null) bus.emit('midi.cue', { deck: 'B', index: idx, time: cue });
      }
    }

    // CC messages
    if (status === 0xb0) {
      const cc = d1;
      const value = d2 / 127;
      if (cc === 0) bus.emit('crossfader', value);
      if (cc === 1) bus.emit('deck.gain', { deck: 'A', value: value * 1.5 });
      if (cc === 2) bus.emit('deck.gain', { deck: 'B', value: value * 1.5 });
      if (cc === 3) bus.emit('deck.eq', { deck: 'A', band: 'low', value: (value - 0.5) * 24 });
      if (cc === 4) bus.emit('deck.eq', { deck: 'A', band: 'mid', value: (value - 0.5) * 24 });
      if (cc === 5) bus.emit('deck.eq', { deck: 'A', band: 'high', value: (value - 0.5) * 24 });
      if (cc === 6) bus.emit('deck.eq', { deck: 'B', band: 'low', value: (value - 0.5) * 24 });
      if (cc === 7) bus.emit('deck.eq', { deck: 'B', band: 'mid', value: (value - 0.5) * 24 });
      if (cc === 8) bus.emit('deck.eq', { deck: 'B', band: 'high', value: (value - 0.5) * 24 });
    }

    // Transport (note 52 = A play/pause, 53 = B play/pause)
    if (status === 0x90 && d2 > 0) {
      if (d1 === 52) bus.emit('midi.transport', { deck: 'A' });
      if (d1 === 53) bus.emit('midi.transport', { deck: 'B' });
    }
  }

  dispose() {
    this.handlers.clear();
    this.access?.inputs.forEach((input) => { input.onmidimessage = null; });
    this.enabled = false;
  }
}
