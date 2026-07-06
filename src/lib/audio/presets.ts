// DnB drum kit presets + Amen-inspired patterns.
// Patterns are 16 steps per bar. Rows: kick, snare, closed hat, open hat, ride, rim, clap, perc.

export type DrumRow = "kick" | "snare" | "chat" | "ohat" | "ride" | "rim" | "clap" | "perc";
export const DRUM_ROWS: DrumRow[] = ["kick", "snare", "chat", "ohat", "ride", "rim", "clap", "perc"];

export type DrumPattern = Record<DrumRow, boolean[]>;

const empty = (): DrumPattern =>
  Object.fromEntries(DRUM_ROWS.map((r) => [r, Array(16).fill(false)])) as DrumPattern;

const P = (spec: Partial<Record<DrumRow, string>>): DrumPattern => {
  const p = empty();
  for (const [k, v] of Object.entries(spec)) {
    p[k as DrumRow] = v!.split("").map((c) => c === "x" || c === "X");
  }
  return p;
};

export type DnbPreset = {
  id: string;
  name: string;
  description: string;
  bpm: number;
  swing: number;
  pattern: DrumPattern;
};

export const DNB_PRESETS: DnbPreset[] = [
  {
    id: "amen",
    name: "Amen Break",
    description: "Classic Amen chop — the DNA of jungle.",
    bpm: 172,
    swing: 0.08,
    pattern: P({
      kick:  "x..x..x.........",
      snare: "....x.......x..x",
      chat:  "x.x.x.x.x.x.x.x.",
      ride:  "................",
      perc:  "........x.......",
    }),
  },
  {
    id: "liquid",
    name: "Liquid",
    description: "Smooth two-step with airy hats.",
    bpm: 174,
    swing: 0.06,
    pattern: P({
      kick:  "x.......x.......",
      snare: "....x.......x...",
      chat:  "x.x.x.x.x.x.x.x.",
      ohat:  "..x...x...x...x.",
    }),
  },
  {
    id: "jungle",
    name: "Jungle Rollers",
    description: "Amen-adjacent chops, ghost snares.",
    bpm: 172,
    swing: 0.12,
    pattern: P({
      kick:  "x..x.....x......",
      snare: "....x..x....x.xx",
      chat:  "xxxxxxxxxxxxxxxx",
      rim:   "..x.......x.....",
    }),
  },
  {
    id: "neuro",
    name: "Neurofunk",
    description: "Tight, mechanical, reese-ready.",
    bpm: 174,
    swing: 0,
    pattern: P({
      kick:  "x.......x.......",
      snare: "....x.......x...",
      chat:  "x.x.x.x.x.x.x.x.",
      ride:  "..x...x...x...x.",
      perc:  ".......x.......x",
    }),
  },
  {
    id: "rollers",
    name: "Rollers",
    description: "Driving kick, minimal snare, deep groove.",
    bpm: 170,
    swing: 0.04,
    pattern: P({
      kick:  "x.....x.x.......",
      snare: "....x.......x...",
      chat:  "xxxxxxxxxxxxxxxx",
      clap:  "............x...",
    }),
  },
  {
    id: "dark",
    name: "Dark Minimal",
    description: "Sparse, sub-forward, menacing.",
    bpm: 174,
    swing: 0,
    pattern: P({
      kick:  "x...............",
      snare: "....x.......x...",
      chat:  "..x...x...x...x.",
      perc:  ".......x........",
    }),
  },
];

export type BassPreset = {
  id: string;
  name: string;
  // 16 steps of MIDI note or null
  notes: (number | null)[];
};

// Root notes assume A minor by default (A1 = 33). User can transpose live.
export const BASS_PRESETS: BassPreset[] = [
  {
    id: "sub-hold",
    name: "Sub Hold",
    notes: [33, null, null, null, null, null, null, null, 33, null, null, null, null, null, null, null],
  },
  {
    id: "reese-roll",
    name: "Reese Roller",
    notes: [33, null, 33, null, 36, null, 33, null, 33, null, 33, null, 31, null, 33, null],
  },
  {
    id: "step-bass",
    name: "Step Bass",
    notes: [33, null, null, 36, null, null, 33, null, 40, null, null, 36, null, null, 33, null],
  },
  {
    id: "amen-bass",
    name: "Amen Bass",
    notes: [33, null, null, null, 33, null, 36, null, 33, null, null, 40, 38, null, 36, null],
  },
];

export const BPM_PRESETS = [160, 165, 170, 172, 174, 176];
