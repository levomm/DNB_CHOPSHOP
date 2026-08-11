<div align="center">

# DNB CHOPSHOP

### A browser-based drum & bass workstation for turning old samples into new ideas.

[![React](https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB)](#tech-stack)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)](#tech-stack)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)](#tech-stack)
[![Tone.js](https://img.shields.io/badge/Audio-Tone.js-F734D7?style=flat-square)](#audio-engine)
[![Bun](https://img.shields.io/badge/Runtime-Bun-14151A?style=flat-square&logo=bun&logoColor=white)](#local-development)
[![Status](https://img.shields.io/badge/status-active%20prototype-BDFF00?style=flat-square&labelColor=151515)](#project-status)

**Analyze transients · Slice breaks · Generate variations · Sequence drums and bass · Export stems and MIDI**

[Overview](#overview) · [Features](#features) · [Workflow](#workflow) · [Architecture](#architecture) · [Local Development](#local-development)

</div>

![DNB CHOPSHOP studio interface](public/screenshot.png)

## Overview

DNB CHOPSHOP is a dark, hardware-inspired production workspace built for fast drum & bass sketching. Drop in an audio loop and work from a focused browser interface that combines transient analysis, editable chops, variation generation, sequencing, sound shaping, and export tools.

The project is designed around a simple idea: reduce the distance between finding a sample and turning it into a usable DNB arrangement.

## Features

### Sample analysis and chopping

- Load audio directly into the browser.
- Detect transients and estimate tempo and musical key.
- Create editable slices that snap to detected transients.
- Audition every chop immediately from the interface.

### Variation engine

- Generate straight, chopped, half-time, double-time, reversed, pitch-shifted, and stuttered ideas.
- Compare variations without leaving the main workflow.
- Favorite useful results and reuse them in an arrangement.

### Sequencing and arrangement

- Build ideas with 16-step drum, bass, and pad sequencers.
- Arrange chops, drums, bass, and texture lanes on a bar-based timeline.
- Explore DNB-oriented kits and patterns for liquid, jungle, neuro, rollers, and dark minimal styles.

### Sound shaping and export

- Shape material with filtering, drive, reverb, delay, and mood controls.
- Export WAV stems, a stereo mix bounce, and MIDI patterns.
- Keep sample processing local to the browser unless you explicitly save or export a result.

## Workflow

1. **Upload a sample** — start with a break, loop, texture, or other audio source.
2. **Analyze it** — estimate tempo and key, then detect useful transient points.
3. **Create chops** — adjust slices and audition them from one workspace.
4. **Generate variations** — test rhythmic and tonal transformations quickly.
5. **Build the idea** — sequence drums and bass, then arrange the strongest parts.
6. **Export** — save stems, a mix bounce, or MIDI for further work in a DAW.

## Audio Engine

The workstation uses browser audio APIs together with Tone.js and dedicated analysis, playback, preset, state, and variation modules. The audio layer is separated from the interface so analysis and sequencing logic can evolve without turning the main studio component into an unmaintainable blob.

> DNB CHOPSHOP is a creative tool. You remain responsible for clearing any third-party rights attached to samples you use.

## Tech Stack

| Layer | Technology |
|---|---|
| Interface | React 19, TypeScript, Tailwind CSS |
| Routing | TanStack Router / TanStack Start |
| Audio | Tone.js, WaveSurfer.js, @tonejs/midi |
| State | Zustand, TanStack Query |
| Components | Radix UI primitives, shadcn/ui-style system |
| Build tooling | Vite 8, Bun, ESLint, Prettier |

## Architecture

```text
src/
├── components/
│   ├── studio/          # Main production workspace
│   └── ui/              # Reusable interface primitives
├── lib/
│   └── audio/
│       ├── analysis.ts  # Transient, tempo, and key analysis
│       ├── engine.ts    # Playback and audio processing
│       ├── presets.ts   # DNB-oriented sound and pattern presets
│       ├── store.ts     # Audio session state
│       └── variations.ts# Chop and groove transformations
├── routes/
│   ├── index.tsx        # Product landing page
│   ├── projects.tsx     # Saved project view
│   └── studio.tsx       # Studio route
└── styles.css           # Theme and visual system
```

## Local Development

### Requirements

- [Bun](https://bun.sh/) installed locally
- A modern browser with Web Audio API support

### Run the project

```bash
git clone https://github.com/levomm/DNB_CHOPSHOP.git
cd DNB_CHOPSHOP
bun install
bun run dev
```

Open the local URL printed by Vite.

### Production build

```bash
bun run build
bun run preview
```

### Code quality

```bash
bun run lint
bun run format
```

## Project Status

DNB CHOPSHOP is an active prototype. The core product direction and interface are implemented, while browser compatibility, audio analysis accuracy, export behavior, and longer-session stability still need broader real-world testing before the project should be treated as production-ready.

## License

No open-source license has been added yet. The source is publicly visible, but reuse, redistribution, and modification rights are not granted until a license is explicitly published.
