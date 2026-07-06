// Pure-browser audio heuristics: transients, tempo, key, energy segmentation.
// No fake AI — everything is deterministic.

export type Transient = { time: number; strength: number };

export function detectTransients(buffer: AudioBuffer, sensitivity = 1.4): Transient[] {
  const data = buffer.getChannelData(0);
  const sr = buffer.sampleRate;
  const frame = 1024;
  const hop = 512;
  const envelope: number[] = [];
  for (let i = 0; i + frame < data.length; i += hop) {
    let sum = 0;
    for (let j = 1; j < frame; j++) {
      const d = data[i + j] - data[i + j - 1];
      sum += d * d;
    }
    envelope.push(Math.sqrt(sum / frame));
  }
  // Adaptive threshold (median + k * MAD)
  const sorted = [...envelope].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] || 0;
  const mad =
    sorted.map((v) => Math.abs(v - median)).sort((a, b) => a - b)[
      Math.floor(sorted.length / 2)
    ] || 0.0001;
  const threshold = median + sensitivity * mad * 3;

  const transients: Transient[] = [];
  let lastIdx = -20;
  for (let i = 2; i < envelope.length - 1; i++) {
    if (
      envelope[i] > threshold &&
      envelope[i] > envelope[i - 1] &&
      envelope[i] >= envelope[i + 1] &&
      i - lastIdx > 6
    ) {
      transients.push({
        time: (i * hop) / sr,
        strength: envelope[i],
      });
      lastIdx = i;
    }
  }
  return transients;
}

export function estimateTempo(transients: Transient[], min = 60, max = 200): number {
  if (transients.length < 4) return 174;
  const ioi: number[] = [];
  for (let i = 1; i < transients.length; i++) {
    ioi.push(transients[i].time - transients[i - 1].time);
  }
  // Try candidate BPMs; score by summed inverse deviation modulo beat
  let bestBpm = 174;
  let bestScore = -Infinity;
  for (let bpm = min; bpm <= max; bpm++) {
    const beat = 60 / bpm;
    let score = 0;
    for (const d of ioi) {
      const ratio = d / beat;
      const nearest = Math.round(ratio);
      if (nearest === 0) continue;
      const err = Math.abs(ratio - nearest) / nearest;
      score += Math.exp(-err * 8);
    }
    if (score > bestScore) {
      bestScore = score;
      bestBpm = bpm;
    }
  }
  return bestBpm;
}

const KEY_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

export function estimateKey(buffer: AudioBuffer): string {
  const data = buffer.getChannelData(0);
  const sr = buffer.sampleRate;
  const chroma = new Array(12).fill(0);
  const n = Math.min(data.length, sr * 30); // first 30s max
  // Simple pitch class energy via zero-crossing + autocorrelation on chunks
  const chunk = 4096;
  for (let i = 0; i + chunk < n; i += chunk) {
    let maxCorr = 0;
    let bestLag = 0;
    for (let lag = 40; lag < 500; lag++) {
      let c = 0;
      for (let j = 0; j < chunk - lag; j++) c += data[i + j] * data[i + j + lag];
      if (c > maxCorr) {
        maxCorr = c;
        bestLag = lag;
      }
    }
    if (bestLag > 0 && maxCorr > 0) {
      const freq = sr / bestLag;
      if (freq > 60 && freq < 2000) {
        const midi = Math.round(69 + 12 * Math.log2(freq / 440));
        chroma[((midi % 12) + 12) % 12] += maxCorr;
      }
    }
  }
  const sum = chroma.reduce((a, b) => a + b, 0) || 1;
  const norm = chroma.map((v) => v / sum);
  let best = { name: "C", score: -Infinity };
  for (let root = 0; root < 12; root++) {
    let maj = 0, min = 0;
    for (let i = 0; i < 12; i++) {
      maj += norm[(i + root) % 12] * MAJOR_PROFILE[i];
      min += norm[(i + root) % 12] * MINOR_PROFILE[i];
    }
    if (maj > best.score) best = { name: `${KEY_NAMES[root]} maj`, score: maj };
    if (min > best.score) best = { name: `${KEY_NAMES[root]} min`, score: min };
  }
  return best.name;
}

export type Slice = {
  id: string;
  start: number;
  end: number;
  kind: "chop" | "phrase" | "texture";
  favorite?: boolean;
};

export function buildSlices(buffer: AudioBuffer, transients: Transient[]): Slice[] {
  const dur = buffer.duration;
  const times = [0, ...transients.map((t) => t.time), dur].filter(
    (v, i, a) => i === 0 || v - a[i - 1] > 0.06,
  );
  const slices: Slice[] = [];
  for (let i = 0; i < times.length - 1; i++) {
    const start = times[i];
    const end = times[i + 1];
    const len = end - start;
    const kind: Slice["kind"] =
      len < 0.35 ? "chop" : len < 1.2 ? "phrase" : "texture";
    slices.push({
      id: `s${i}_${start.toFixed(3)}`,
      start,
      end,
      kind,
    });
  }
  return slices;
}
