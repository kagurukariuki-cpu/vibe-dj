import { useEffect, useState } from 'react';
import { useSamplerStore } from '../store/samplerStore';
import { renderAllBuiltins } from '../engine/builtinSamples';
import { trimBuffer } from '../engine/sampleTrim';
import {
  searchYouTube,
  resolveYouTube,
  fetchYouTubeAudioBuffer,
  extractYouTubeId,
} from '../engine/youtubeClient';
import type { AudioEngine } from '../engine/AudioEngine';
import type { Sampler } from '../engine/Sampler';

interface Props {
  engineRef: React.RefObject<AudioEngine | null>;
  samplerRef: React.RefObject<Sampler | null>;
}

const TIKTOK_PRESETS: { name: string; query: string }[] = [
  { name: 'VINE BOOM', query: 'vine boom sound effect' },
  { name: 'AIR HORN', query: 'air horn sound effect dj' },
  { name: 'BRUH', query: 'bruh sound effect' },
  { name: 'EMOTIONAL', query: 'emotional damage sound effect' },
  { name: 'SHEESH', query: 'sheesh sound effect' },
  { name: 'RIZZ', query: 'rizz sound effect' },
  { name: 'SUS', query: 'among us sus sound effect' },
  { name: 'STONKS', query: 'stonks sound effect' },
];

export function SamplePads({ engineRef, samplerRef }: Props) {
  const pads = useSamplerStore((s) => s.pads);
  const selectedId = useSamplerStore((s) => s.selectedId);
  const selectPad = useSamplerStore((s) => s.selectPad);
  const setPad = useSamplerStore((s) => s.setPad);
  const activeIds = useSamplerStore((s) => s.activeIds);
  const masterVolume = useSamplerStore((s) => s.masterVolume);
  const setMasterVolume = useSamplerStore((s) => s.setMasterVolume);
  const markActive = useSamplerStore((s) => s.markActive);

  const [builtinsReady, setBuiltinsReady] = useState(false);
  const [packBusy, setPackBusy] = useState(false);
  const [packStatus, setPackStatus] = useState('');
  const [packProgress, setPackProgress] = useState({ done: 0, total: TIKTOK_PRESETS.length });
  const [err, setErr] = useState('');
  const [quickQuery, setQuickQuery] = useState('');
  const [quickBusy, setQuickBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      const sampler = samplerRef.current;
      if (!sampler) {
        setTimeout(run, 100);
        return;
      }
      try {
        const all = await renderAllBuiltins(sampler.ctx.sampleRate);
        if (cancelled) return;
        (Object.keys(all) as (keyof typeof all)[]).forEach((id) => {
          sampler.load(`builtin:${id}`, all[id]);
        });
        sampler.setVolume(masterVolume);
        setBuiltinsReady(true);
      } catch (e) {
        console.error('Failed to render built-in samples', e);
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [samplerRef]);

  const triggerPad = (padId: number) => {
    const pad = pads.find((p) => p.id === padId);
    const sampler = samplerRef.current;
    if (!pad || !pad.bufferKey || !sampler) return;
    if (!sampler.has(pad.bufferKey)) return;

    markActive(padId, true);
    const handle = sampler.trigger(pad.bufferKey, {
      volume: pad.volume,
      mode: pad.mode,
    });
    if (!handle) {
      markActive(padId, false);
      return;
    }
    if (pad.mode === 'oneshot') {
      const buf = sampler.buffers.get(pad.bufferKey);
      const ms = buf ? Math.min(2.2, buf.duration) * 1000 : 800;
      setTimeout(() => markActive(padId, false), ms);
    }
  };

  const stopPad = (padId: number) => {
    const pad = pads.find((p) => p.id === padId);
    if (!pad || !pad.bufferKey) return;
    samplerRef.current?.stop(pad.bufferKey);
    markActive(padId, false);
  };

  const handlePadClick = (padId: number, e: React.MouseEvent) => {
    const pad = pads.find((p) => p.id === padId);
    if (!pad) return;
    if (e.shiftKey) {
      selectPad(padId);
      return;
    }
    if (pad.mode === 'gate') return;
    if (pad.mode === 'loop' && activeIds.has(padId)) {
      stopPad(padId);
      return;
    }
    triggerPad(padId);
  };

  const handlePadDown = (padId: number, e: React.PointerEvent) => {
    if (e.shiftKey) return;
    const pad = pads.find((p) => p.id === padId);
    if (pad?.mode === 'gate') triggerPad(padId);
  };

  const handlePadUp = (padId: number) => {
    const pad = pads.find((p) => p.id === padId);
    if (pad?.mode === 'gate') stopPad(padId);
  };

  const handlePadContext = (padId: number, e: React.MouseEvent) => {
    e.preventDefault();
    setPad(padId, {
      bufferKey: null,
      loaded: false,
      source: null,
      sourceLabel: '',
      name: `PAD ${padId + 1}`,
    });
  };

  const cycleMode = (padId: number) => {
    const pad = pads.find((p) => p.id === padId);
    if (!pad) return;
    const next =
      pad.mode === 'oneshot' ? 'loop' : pad.mode === 'loop' ? 'gate' : 'oneshot';
    setPad(padId, { mode: next });
  };

  const loadIntoSelected = async (label: string, url: string) => {
    const engine = engineRef.current;
    const sampler = samplerRef.current;
    if (!engine || !sampler) return;

    const info = await resolveYouTube(url);
    const buffer = await fetchYouTubeAudioBuffer(engine.context, info.streamUrl);
    const trimmed = trimBuffer(buffer, 3.0);
    const key = `pad:${selectedId}:${Date.now()}`;
    sampler.load(key, trimmed);
    setPad(selectedId, {
      bufferKey: key,
      loaded: true,
      source: 'youtube',
      sourceLabel: 'YT',
      name: label.slice(0, 14).toUpperCase(),
    });
  };

  const handleQuickLoad = async () => {
    const q = quickQuery.trim();
    if (!q || quickBusy) return;
    setQuickBusy(true);
    setErr('');
    try {
      if (/^https?:\/\//i.test(q) || /youtu\.?be/i.test(q) || /^[a-zA-Z0-9_-]{11}$/.test(q)) {
        setPackStatus('Loading URL into pad…');
        await loadIntoSelected(`PAD ${selectedId + 1} SOUND`, q);
      } else {
        setPackStatus('Searching…');
        const results = await searchYouTube(q);
        if (results.length === 0) {
          setErr('No results');
        } else {
          setPackStatus(`Loading: ${results[0].title.slice(0, 30)}…`);
          await loadIntoSelected(results[0].title, results[0].url);
        }
      }
      setQuickQuery('');
      setPackStatus('Loaded');
      setTimeout(() => setPackStatus(''), 2500);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setQuickBusy(false);
    }
  };

  const loadTikTokPack = async () => {
    const engine = engineRef.current;
    const sampler = samplerRef.current;
    if (!engine || !sampler || packBusy) return;

    setPackBusy(true);
    setErr('');
    setPackProgress({ done: 0, total: TIKTOK_PRESETS.length });

    for (let i = 0; i < TIKTOK_PRESETS.length; i++) {
      const preset = TIKTOK_PRESETS[i];
      const targetPadId = 8 + i;
      setPackStatus(`Searching ${preset.name}…`);
      try {
        const results = await searchYouTube(preset.query);
        if (results.length === 0) {
          setPackStatus(`No results: ${preset.name}`);
          continue;
        }
        setPackStatus(`Loading ${preset.name}…`);
        const info = await resolveYouTube(results[0].url);
        const buffer = await fetchYouTubeAudioBuffer(engine.context, info.streamUrl);
        const trimmed = trimBuffer(buffer, 2.5);
        const key = `pad:${targetPadId}:${Date.now()}`;
        sampler.load(key, trimmed);
        setPad(targetPadId, {
          bufferKey: key,
          loaded: true,
          source: 'youtube',
          sourceLabel: 'TIKTOK',
          name: preset.name.slice(0, 14).toUpperCase(),
        });
      } catch (e) {
        console.error(`TikTok pack failed for ${preset.name}`, e);
      }
      setPackProgress({ done: i + 1, total: TIKTOK_PRESETS.length });
    }

    setPackBusy(false);
    setPackStatus('TikTok pack loaded');
    setTimeout(() => setPackStatus(''), 3000);
  };

  const clearNonBuiltins = () => {
    const sampler = samplerRef.current;
    if (!sampler) return;
    sampler.buffers.forEach((b, k) => {
      if (!k.startsWith('builtin:')) sampler.unload(k);
    });
    useSamplerStore.getState().resetBuiltins();
  };

  return (
    <div className="sampler-panel">
      <div className="sampler-toolbar">
        <button
          className="sampler-btn tik"
          onClick={loadTikTokPack}
          disabled={packBusy}
          title="Auto-load 8 famous TikTok sounds into pads 9–16 (YouTube search)"
        >
          {packBusy ? `⏳ ${packProgress.done}/${packProgress.total}` : '🔥 TIKTOK PACK'}
        </button>

        <div className="sampler-target">
          <span>TARGET</span>
          <strong>#{selectedId + 1} · {pads[selectedId]?.name}</strong>
        </div>

        <div className="sampler-vol">
          <span>VOL</span>
          <input
            type="range"
            min="0"
            max="1.5"
            step="0.01"
            value={masterVolume}
            onChange={(e) => {
              const v = Number(e.target.value);
              setMasterVolume(v);
              samplerRef.current?.setVolume(v);
            }}
          />
          <span className="sampler-vol-val">{Math.round(masterVolume * 100)}%</span>
        </div>

        <button className="sampler-btn" onClick={() => samplerRef.current?.stopAll()} title="Stop all loops/gates">
          ■ STOP
        </button>
        <button className="sampler-btn" onClick={clearNonBuiltins} title="Clear non-builtin samples, restore default kit">
          ↺ RESET
        </button>
      </div>

      <div className="sampler-quick-row">
        <input
          className="sampler-quick-input"
          placeholder="Paste YouTube URL or type a sound (e.g. 'air horn') → loads into TARGET pad"
          value={quickQuery}
          onChange={(e) => setQuickQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleQuickLoad();
          }}
          disabled={quickBusy}
        />
        <button className="sampler-btn" onClick={handleQuickLoad} disabled={quickBusy || !quickQuery.trim()}>
          {quickBusy ? '…' : 'LOAD'}
        </button>
      </div>

      {(packStatus || err) && (
        <div className={`sampler-status ${err ? 'error' : ''}`}>{err || packStatus}</div>
      )}

      <div className="sampler-grid">
        {pads.map((pad) => {
          const isSel = pad.id === selectedId;
          const isActive = activeIds.has(pad.id);
          const hasBuff = !!pad.bufferKey && !!samplerRef.current?.has(pad.bufferKey);
          const ready = pad.loaded && (pad.source === 'builtin' ? builtinsReady : hasBuff);
          return (
            <button
              key={pad.id}
              className={`spad ${isSel ? 'sel' : ''} ${isActive ? 'active' : ''} ${!ready ? 'empty' : ''}`}
              style={{ ['--pad-color' as any]: pad.color }}
              onClick={(e) => handlePadClick(pad.id, e)}
              onPointerDown={(e) => handlePadDown(pad.id, e)}
              onPointerUp={() => handlePadUp(pad.id)}
              onPointerCancel={() => handlePadUp(pad.id)}
              onContextMenu={(e) => handlePadContext(pad.id, e)}
              onDoubleClick={(e) => {
                e.stopPropagation();
                cycleMode(pad.id);
              }}
              title={`${pad.name} · ${pad.sourceLabel || 'empty'} · mode: ${pad.mode} · double-click cycles · Shift+click selects as load target · Right-click clears`}
            >
              <span className="spad-num">{pad.id + 1}</span>
              <span className="spad-name">{pad.name}</span>
              <span className="spad-src">{pad.sourceLabel}</span>
              <span className="spad-mode">{pad.mode === 'oneshot' ? '1' : pad.mode === 'loop' ? '∞' : 'G'}</span>
              {isActive && <span className="spad-led" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
