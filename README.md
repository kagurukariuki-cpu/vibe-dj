# Vibe DJ

Browser-based dual-deck DJ mixer with local file and live YouTube tab-capture support.

## Architecture
- `src/engine/` — real-time audio core (never blocks, never touches UI)
- `src/engine/sources/` — deck source adapters (file, YouTube capture)
- `src/engine/policy.ts` — mixing-only enforcement for captured sources
- `src/store/` — UI mirror of engine state (Zustand)
- `src/ui/` — presentation only

## Run

    npm install
    npm run dev

## Roadmap
- [x] Dual decks, EQ, crossfader
- [x] File + YouTube capture sources
- [ ] Waveform + playhead
- [ ] BPM / beatgrid / sync
- [ ] Loops + hot cues
- [ ] Controller mapping
- [ ] Stem separation
