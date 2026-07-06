// Generate loop variations using OfflineAudioContext — no external stretchers.
import type { Slice } from "./analysis";

export type VariationKind =
  | "straight"
  | "chopped"
  | "half-time"
  | "double-time"
  | "reversed"
  | "pitched-up"
  | "stutter";

export type Variation = {
  id: string;
  kind: VariationKind;
  label: string;
  buffer: AudioBuffer;
};

async function render(
  channels: number,
  length: number,
  sampleRate: number,
  build: (ctx: OfflineAudioContext) => void,
): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(channels, Math.max(1, Math.floor(length)), sampleRate);
  build(ctx);
  return await ctx.startRendering();
}

function sliceBuffer(src: AudioBuffer, start: number, end: number): AudioBuffer {
  const sr = src.sampleRate;
  const s = Math.max(0, Math.floor(start * sr));
  const e = Math.min(src.length, Math.floor(end * sr));
  const len = Math.max(1, e - s);
  const out = new AudioBuffer({
    length: len,
    numberOfChannels: src.numberOfChannels,
    sampleRate: sr,
  });
  for (let c = 0; c < src.numberOfChannels; c++) {
    out.copyToChannel(src.getChannelData(c).slice(s, e), c);
  }
  return out;
}

function reverseBuffer(src: AudioBuffer): AudioBuffer {
  const out = new AudioBuffer({
    length: src.length,
    numberOfChannels: src.numberOfChannels,
    sampleRate: src.sampleRate,
  });
  for (let c = 0; c < src.numberOfChannels; c++) {
    const d = Float32Array.from(src.getChannelData(c));
    d.reverse();
    out.copyToChannel(d, c);
  }
  return out;
}

export async function generateVariations(
  source: AudioBuffer,
  slices: Slice[],
): Promise<Variation[]> {
  const sr = source.sampleRate;
  const ch = source.numberOfChannels;
  const usable = slices.filter((s) => s.end - s.start > 0.04).slice(0, 32);
  const out: Variation[] = [];

  // 1. Straight
  out.push({
    id: "v-straight",
    kind: "straight",
    label: "Straight loop",
    buffer: source,
  });

  // 2. Chopped — random reordering of slices
  if (usable.length > 2) {
    const order = [...usable].sort(() => Math.random() - 0.5);
    const totalLen = order.reduce((a, s) => a + (s.end - s.start), 0);
    const buf = await render(ch, totalLen * sr, sr, (ctx) => {
      let t = 0;
      for (const s of order) {
        const b = sliceBuffer(source, s.start, s.end);
        const node = ctx.createBufferSource();
        node.buffer = b;
        node.connect(ctx.destination);
        node.start(t);
        t += b.duration;
      }
    });
    out.push({ id: "v-chopped", kind: "chopped", label: "Chopped", buffer: buf });
  }

  // 3. Half-time (playbackRate 0.5, length doubles)
  const halfBuf = await render(ch, source.length * 2, sr, (ctx) => {
    const n = ctx.createBufferSource();
    n.buffer = source;
    n.playbackRate.value = 0.5;
    n.connect(ctx.destination);
    n.start(0);
  });
  out.push({ id: "v-half", kind: "half-time", label: "Half-time", buffer: halfBuf });

  // 4. Double-time
  const dblBuf = await render(ch, Math.max(1, source.length / 2), sr, (ctx) => {
    const n = ctx.createBufferSource();
    n.buffer = source;
    n.playbackRate.value = 2;
    n.connect(ctx.destination);
    n.start(0);
  });
  out.push({ id: "v-double", kind: "double-time", label: "Double-time", buffer: dblBuf });

  // 5. Reversed
  out.push({
    id: "v-reverse",
    kind: "reversed",
    label: "Reversed",
    buffer: reverseBuffer(source),
  });

  // 6. Pitched up (+5 semitones)
  const semis = 5;
  const rate = Math.pow(2, semis / 12);
  const pitchBuf = await render(ch, source.length / rate, sr, (ctx) => {
    const n = ctx.createBufferSource();
    n.buffer = source;
    n.playbackRate.value = rate;
    n.connect(ctx.destination);
    n.start(0);
  });
  out.push({
    id: "v-pitch",
    kind: "pitched-up",
    label: `Pitch +${semis}st`,
    buffer: pitchBuf,
  });

  // 7. Stutter — repeat first short slice 8x
  if (usable.length > 0) {
    const s = usable[0];
    const b = sliceBuffer(source, s.start, Math.min(s.end, s.start + 0.15));
    const total = b.length * 8;
    const stBuf = await render(ch, total, sr, (ctx) => {
      for (let i = 0; i < 8; i++) {
        const n = ctx.createBufferSource();
        n.buffer = b;
        n.connect(ctx.destination);
        n.start((i * b.length) / sr);
      }
    });
    out.push({ id: "v-stutter", kind: "stutter", label: "Stutter", buffer: stBuf });
  }

  return out;
}

// WAV export
export function bufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sr = buffer.sampleRate;
  const len = buffer.length * numChannels * 2 + 44;
  const ab = new ArrayBuffer(len);
  const view = new DataView(ab);
  let p = 0;
  const w = (s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(p++, s.charCodeAt(i));
  };
  w("RIFF");
  view.setUint32(p, len - 8, true); p += 4;
  w("WAVE"); w("fmt ");
  view.setUint32(p, 16, true); p += 4;
  view.setUint16(p, 1, true); p += 2;
  view.setUint16(p, numChannels, true); p += 2;
  view.setUint32(p, sr, true); p += 4;
  view.setUint32(p, sr * numChannels * 2, true); p += 4;
  view.setUint16(p, numChannels * 2, true); p += 2;
  view.setUint16(p, 16, true); p += 2;
  w("data");
  view.setUint32(p, buffer.length * numChannels * 2, true); p += 4;
  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) channels.push(buffer.getChannelData(c));
  for (let i = 0; i < buffer.length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(p, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      p += 2;
    }
  }
  return new Blob([ab], { type: "audio/wav" });
}
