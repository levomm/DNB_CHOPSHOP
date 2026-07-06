# CHOPSHOP — Sample-to-DnB MVP

A dark, producer-focused web app that ingests an old sample, auto-slices it, suggests loops, and lets the user build a drum-and-bass idea around it in-browser.

## 1. Scope (MVP only)

In:
- Upload `.wav/.mp3/.aiff/.flac` (client-side, no server processing)
- Auto transient detection + tempo/key estimate (heuristics, not fake AI)
- Interactive waveform editor (Wavesurfer.js): zoom, drag markers, snap-to-transient, loop region, per-slice audition
- Loop variation generator: straight, chopped, half-time, double-time, reversed, pitch-shifted, stutter (7 variants)
- A/B compare, favorite, randomize, mood sliders (aggressive / musical / minimal / broken)
- Beat workspace: BPM, time-stretch sync, 16-step drum sequencer, 16-step bass sequencer, one pad lane, 8/16-bar arrangement
- DnB preset kits: liquid, jungle, neuro, rollers, dark minimal + Amen-break chop patterns
- BPM presets 160/165/170/172/174/176, tap tempo, swing, master filter, mute/solo per lane
- Export: chopped stems (zip of WAVs), loop pack, full preview mix (WAV), MIDI for drums+bass
- Save/load projects (Lovable Cloud + local IndexedDB fallback)
- Rights checkbox + copyright disclaimer on upload
- Keyboard shortcuts: Space play, S slice, ⌘Z undo, ⌘D duplicate, R randomize

Out (v2):
- Real ML stem separation, real key detection via CQT, collaborative projects, cloud rendering, account-based sharing

## 2. Tech Stack

- TanStack Start (already scaffolded) + React + TS + Tailwind v4
- Audio: Web Audio API + Tone.js (transport, sequencers, effects)
- Waveform: wavesurfer.js v7 + regions plugin
- Time-stretch/pitch: soundtouchjs (WASM) for offline rendering
- State: Zustand (per-page store, no global sprawl)
- MIDI export: @tonejs/midi
- Zip export: jszip + file-saver
- Backend: Lovable Cloud (Supabase) for auth + project rows + Storage bucket `samples` (private, per-user RLS)
- Local-first: IndexedDB via `idb` for offline project cache; sync to Cloud on sign-in

Note: no Next.js — the template is TanStack Start. All audio runs in browser; Cloud only stores metadata + original sample.

## 3. Routes

```text
src/routes/
  __root.tsx                (updated head: real title, dark theme class on <html>)
  index.tsx                 Landing (hero, demo waveform loop, upload CTA)
  _authenticated/
    route.tsx               auth gate (existing pattern)
    studio.$projectId.tsx   Studio (main workspace)
    projects.tsx            Saved projects grid
  auth.tsx                  Sign in / up
  api/public/health.ts      (skip; not needed)
```

Unauth users can try Studio in "sandbox mode" (no save) via `/studio/new`; saving prompts sign-in.

## 4. Component Hierarchy

```text
Studio
├── TopBar (project name, BPM, key, tap tempo, undo/redo, save, export menu)
├── LeftRail (Upload/Replace, Slice tools, Mood sliders, Variation list)
├── Center
│   ├── WaveformPanel (wavesurfer + region overlay + transient ticks)
│   ├── SliceStrip (thumbnails of chops, play buttons, favorite ★)
│   └── ArrangementTimeline (8/16 bar grid, drag loops onto lanes)
├── RightRail
│   ├── EffectsPanel (reverse, gate, filter, stutter, pitch ±12st)
│   └── PresetPicker (DnB kits + Amen patterns)
└── Bottom
    ├── DrumSequencer (8 lanes × 16 steps, swing, mute/solo)
    ├── BassSequencer (1 lane × 16 steps, note + octave)
    └── TransportBar (play/stop, loop, master filter, quick render)
```

Shared: `<PlayButton />`, `<StepCell />`, `<Knob />`, `<Meter />`, `<RightsCheckbox />`.

## 5. Audio Engine (heuristics, no fake AI)

- Transients: HFC (high-frequency content) onset detection on 2048-sample frames, adaptive threshold = median + k·MAD
- Tempo: autocorrelation of onset envelope, restricted to 60–200 BPM, snap to DnB range if confidence low
- Key: chroma vector via FFT bins folded to 12 pitch classes, Krumhansl-Schmuckle profile match (major/minor)
- Loop suggestions: find repeated segments via self-similarity matrix on MFCC-lite (band energies), score by length ≈ 1/2/4 bars at detected BPM
- Slice types: transient-dense → "chop"; low-energy sustained → "texture"; medium → "phrase"
- Variations generated offline with OfflineAudioContext + soundtouchjs

All heuristics live in `src/lib/audio/*.ts`, pure functions, unit-testable.

## 6. Database Schema (Lovable Cloud)

```sql
-- projects
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  bpm numeric not null default 174,
  key text,
  sample_path text,          -- storage path in 'samples' bucket
  data jsonb not null,       -- slices, variations, sequencer state, arrangement
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
grant select, insert, update, delete on public.projects to authenticated;
grant all on public.projects to service_role;
alter table public.projects enable row level security;
create policy "own projects" on public.projects for all
  to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- storage bucket 'samples' (private), RLS: users can rw only under {user_id}/...
```

No roles table needed for MVP (single-tier users).

## 7. Design

- Dark charcoal `oklch(0.16 0.01 260)` base, panel `oklch(0.20 0.01 260)`
- Neon accents: cyan `oklch(0.85 0.15 200)` primary, magenta `oklch(0.72 0.24 340)` for chops, lime `oklch(0.88 0.22 140)` for active step
- Type: display "Space Grotesk", mono "JetBrains Mono" for numbers/BPM/step indices, UI "Inter Tight"
- Waveform-centric: waveform is the largest element on Studio, always visible
- Micro-interactions: step cells pulse on hit; slice cards flash on play; tap-tempo button ripples

## 8. MVP Build Order

1. Cloud enable + schema + storage bucket + auth route
2. Landing page (hero, features strip, upload CTA → `/studio/new`)
3. Studio shell + waveform panel + upload flow + rights checkbox
4. Transient detection + auto-slice + slice audition
5. Loop variation generator (7 variants) + A/B + favorites
6. BPM sync + time-stretch of selected loop
7. Drum sequencer + DnB kit presets + Amen patterns
8. Bass sequencer + reese/sub presets
9. Arrangement timeline (drag loops onto 8/16 bar grid)
10. Effects panel + master filter + swing
11. Export (stems zip, mix wav, MIDI)
12. Save/load (Cloud + IndexedDB), Saved Projects page
13. Keyboard shortcuts + undo/redo (Zustand + temporal middleware)
14. Polish: tap tempo, mood sliders, quick render, mobile fallback layout

## 9. Placeholder Assets

- 1 royalty-free demo sample bundled at `src/assets/demo-sample.mp3` (short vintage-style loop, self-generated via OfflineAudioContext at build if licensing is a concern — otherwise use a CC0 clip)
- 5 DnB drum kit sample sets (kick/snare/hat/ride/rim/shaker/clap/perc) under `src/assets/kits/{liquid,jungle,neuro,rollers,dark}/` — CC0 one-shots
- Amen chop map JSON with 8 preset step patterns

## 10. Compliance Copy

Upload dialog blocks continue until user ticks:
> "I confirm I own or have the rights to use this audio, and I understand I'm solely responsible for clearing any third-party copyrights. CHOPSHOP does not grant rights to uploaded material."

Footer disclaimer on Landing + Studio.

## 11. Open Questions Deferred

I'll pick sensible defaults during build unless you object:
- Auth: email/password + Google via Lovable Cloud
- Storage quota: 25 MB per sample, 20 projects per user (soft)
- Exports run fully client-side (no server render)
- Mobile: read-only preview + play; editing disabled below 768px with a "use desktop" notice
