import { useDeckStore, type DeckId } from '../store/deckStore';
import { bus } from '../engine/ControlBus';
import { Knob } from './Knob';
import { VerticalFader } from './VerticalFader';

function DeckChannelStrip({ deck }: { deck: DeckId }) {
  const state = useDeckStore((s) => s.decks[deck]);
  const setDeck = useDeckStore((s) => s.setDeck);
  const isMaster = useDeckStore((s) => s.masterDeck === deck);

  const emitGain = (value: number) => {
    setDeck(deck, { gain: value });
    bus.emit('deck.gain', { deck, value });
  };

  const emitEq = (band: 'low' | 'mid' | 'high', value: number) => {
    const patch =
      band === 'low' ? { eqLow: value } : band === 'mid' ? { eqMid: value } : { eqHigh: value };
    setDeck(deck, patch);
    bus.emit('deck.eq', { deck, band, value });
  };

  const emitFilter = (value: number) => {
    setDeck(deck, { filter: value });
    bus.emit('deck.filter', { deck, value });
  };

  const emitEcho = (value: number) => {
    setDeck(deck, { echo: value });
    const delaySeconds = state.bpm > 0 ? (60 / state.bpm) * state.echoBeats : 0.3;
    bus.emit('deck.echo', { deck, mix: value, delaySeconds });
  };

  const emitReverb = (value: number) => {
    setDeck(deck, { reverb: value });
    bus.emit('deck.reverb', { deck, mix: value });
  };

  const emitFlanger = (value: number) => {
    setDeck(deck, { flanger: value });
    bus.emit('deck.flanger', { deck, mix: value });
  };

  const killActive = (band: 'low' | 'mid' | 'high') => {
    const cur = band === 'low' ? state.eqLow : band === 'mid' ? state.eqMid : state.eqHigh;
    return cur <= -11.5;
  };

  const toggleKill = (band: 'low' | 'mid' | 'high') => {
    emitEq(band, killActive(band) ? 0 : -12);
  };

  return (
    <div className="mx-strip" data-deck={deck}>
      <div className="mx-strip-head">
        CH {deck}
        {isMaster && <span className="mx-master-chip">MASTER</span>}
      </div>
      <div className="mx-knob-grid">
        <Knob
          value={state.eqHigh}
          min={-12}
          max={12}
          defaultValue={0}
          label="HI"
          formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(0)}`}
          onChange={(v) => emitEq('high', v)}
        />
        <Knob
          value={state.eqMid}
          min={-12}
          max={12}
          defaultValue={0}
          label="MID"
          formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(0)}`}
          onChange={(v) => emitEq('mid', v)}
        />
        <Knob
          value={state.eqLow}
          min={-12}
          max={12}
          defaultValue={0}
          label="LOW"
          formatValue={(v) => `${v > 0 ? '+' : ''}${v.toFixed(0)}`}
          onChange={(v) => emitEq('low', v)}
        />
        <Knob
          value={state.filter}
          min={0}
          max={1}
          defaultValue={1}
          label="FLT"
          formatValue={(v) => v.toFixed(2)}
          onChange={emitFilter}
        />
        <Knob
          value={state.echo}
          min={0}
          max={1}
          defaultValue={0}
          label="ECHO"
          formatValue={(v) => `${Math.round(v * 100)}`}
          onChange={emitEcho}
        />
        <Knob
          value={state.reverb}
          min={0}
          max={1}
          defaultValue={0}
          label="REV"
          formatValue={(v) => `${Math.round(v * 100)}`}
          onChange={emitReverb}
        />
        <Knob
          value={state.flanger}
          min={0}
          max={1}
          defaultValue={0}
          label="FLNG"
          formatValue={(v) => `${Math.round(v * 100)}`}
          onChange={emitFlanger}
        />
        <Knob
          value={state.gain}
          min={0}
          max={1.5}
          defaultValue={1}
          label="GAIN"
          formatValue={(v) => `${Math.round(v * 100)}%`}
          onChange={emitGain}
        />
      </div>

      <div className="mx-kill-row">
        <span className="mx-kill-label">KILL</span>
        {(['high', 'mid', 'low'] as const).map((b) => (
          <button
            key={b}
            className={`mx-kill-btn ${killActive(b) ? 'active' : ''}`}
            onClick={() => toggleKill(b)}
            title={`Kill ${b} band (max cut −12)`}
          >
            {b[0].toUpperCase()}
          </button>
        ))}
      </div>

      <div className="mx-echo-row">
        <span className="mx-echo-label">ECHO ÷</span>
        <select
          className="mx-div-select"
          value={state.echoBeats}
          onChange={(e) => {
            const beats = Number(e.target.value);
            setDeck(deck, { echoBeats: beats });
            const delaySeconds = state.bpm > 0 ? (60 / state.bpm) * beats : 0.3;
            bus.emit('deck.echo', { deck, mix: state.echo, delaySeconds });
          }}
          title="Echo beat division"
        >
          <option value={0.25}>¼</option>
          <option value={0.5}>½</option>
          <option value={1}>1</option>
          <option value={2}>2</option>
        </select>
      </div>
    </div>
  );
}

export function Mixer() {
  const crossfader = useDeckStore((s) => s.crossfader);
  const setCrossfader = useDeckStore((s) => s.setCrossfader);
  const masterEcho = useDeckStore((s) => s.masterEcho);
  const masterReverb = useDeckStore((s) => s.masterReverb);
  const setMaster = useDeckStore((s) => s.setMaster);
  const deckA = useDeckStore((s) => s.decks.A);
  const deckB = useDeckStore((s) => s.decks.B);
  const setDeck = useDeckStore((s) => s.setDeck);

  const maxBpm = Math.max(deckA.bpm, deckB.bpm);

  const emitChannelGain = (deck: DeckId, value: number) => {
    setDeck(deck, { gain: value });
    bus.emit('deck.gain', { deck, value });
  };

  return (
    <div className="mixer">
      <div className="mx-top">
        <span className="mx-title">MASTER</span>
        <span className="mx-bpm-badge">
          {maxBpm > 0 ? `${maxBpm.toFixed(0)} BPM` : '-- BPM'}
        </span>
        <div className="mx-master-knobs">
          <Knob
            value={masterEcho}
            min={0}
            max={1}
            defaultValue={0}
            label="M.ECHO"
            formatValue={(v) => `${Math.round(v * 100)}`}
            onChange={(mix) => {
              setMaster({ masterEcho: mix });
              const state = useDeckStore.getState();
              const bpm = Math.max(state.decks.A.bpm, state.decks.B.bpm);
              const delaySeconds = bpm > 0 ? (60 / bpm) * 0.5 : 0.3;
              bus.emit('master.echo', { mix, delaySeconds });
            }}
          />
          <Knob
            value={masterReverb}
            min={0}
            max={1}
            defaultValue={0}
            label="M.REV"
            formatValue={(v) => `${Math.round(v * 100)}`}
            onChange={(mix) => {
              setMaster({ masterReverb: mix });
              bus.emit('master.reverb', { mix });
            }}
          />
        </div>
      </div>

      <div className="mx-main">
        <DeckChannelStrip deck="A" />

        <div className="mx-core">
          <div className="mx-vu-row">
            <div className={`vu-col ${deckA.playing ? 'active' : ''}`} data-deck="A">
              <span className="vu-leds">
                {Array.from({ length: 8 }).map((_, i) => (
                  <i key={i} className="vu-seg" />
                ))}
              </span>
            </div>
            <div className={`vu-col ${deckB.playing ? 'active' : ''}`} data-deck="B">
              <span className="vu-leds">
                {Array.from({ length: 8 }).map((_, i) => (
                  <i key={i} className="vu-seg" />
                ))}
              </span>
            </div>
          </div>

          <div className="mx-faders-row">
            <div className="mx-fader-col" data-deck="A">
              <span className="mx-ch-tag">A</span>
              <VerticalFader
                value={deckA.gain}
                min={0}
                max={1.5}
                step={0.01}
                onChange={(v) => emitChannelGain('A', v)}
                deck="A"
                label="Deck A volume"
              />
              <span className="mx-fader-val">{Math.round(deckA.gain * 100)}%</span>
            </div>

            <div className="mx-fader-col" data-deck="B">
              <span className="mx-ch-tag">B</span>
              <VerticalFader
                value={deckB.gain}
                min={0}
                max={1.5}
                step={0.01}
                onChange={(v) => emitChannelGain('B', v)}
                deck="B"
                label="Deck B volume"
              />
              <span className="mx-fader-val">{Math.round(deckB.gain * 100)}%</span>
            </div>
          </div>
        </div>

        <DeckChannelStrip deck="B" />
      </div>

      <div className="mixer-xfader">
        <span className="xfader-label">CROSSFADER</span>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={crossfader}
          onChange={(e) => {
            const value = Number(e.target.value);
            setCrossfader(value);
            bus.emit('crossfader', value);
          }}
        />
        <div className="xfader-labels">
          <span>A</span>
          <span>B</span>
        </div>
      </div>
    </div>
  );
}
