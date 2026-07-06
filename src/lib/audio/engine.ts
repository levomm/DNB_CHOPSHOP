// Tone.js-backed transport, drum synthesis, bass synthesis, master filter.
import * as Tone from "tone";
import { DRUM_ROWS, type DrumPattern, type DrumRow } from "./presets";

let ready = false;
let master: Tone.Filter | null = null;
let drumSynths: Record<DrumRow, () => void> | null = null;
let bassSynth: Tone.MonoSynth | null = null;
let sampleGain: Tone.Gain | null = null;
let samplePlayer: Tone.Player | null = null;

export async function initEngine() {
  if (ready) return;
  await Tone.start();
  master = new Tone.Filter(20000, "lowpass").toDestination();

  const kick = new Tone.MembraneSynth({
    pitchDecay: 0.02,
    octaves: 6,
    envelope: { attack: 0.001, decay: 0.25, sustain: 0, release: 0.2 },
  }).connect(master);
  const snare = new Tone.NoiseSynth({
    noise: { type: "white" },
    envelope: { attack: 0.001, decay: 0.15, sustain: 0 },
  }).connect(master);
  const chat = new Tone.MetalSynth({
    envelope: { attack: 0.001, decay: 0.04, release: 0.02 },
    harmonicity: 5.1,
    modulationIndex: 32,
    resonance: 8000,
    octaves: 1.5,
  } as ConstructorParameters<typeof Tone.MetalSynth>[0]).connect(master);
  chat.volume.value = -24;
  const ohat = new Tone.MetalSynth({
    envelope: { attack: 0.001, decay: 0.2, release: 0.1 },
    harmonicity: 5.1,
    modulationIndex: 32,
    resonance: 6000,
    octaves: 1.5,
  } as ConstructorParameters<typeof Tone.MetalSynth>[0]).connect(master);
  ohat.volume.value = -22;
  const ride = new Tone.MetalSynth({
    envelope: { attack: 0.001, decay: 0.3, release: 0.2 },
    harmonicity: 3.1,
    modulationIndex: 16,
    resonance: 4000,
    octaves: 1.5,
  } as ConstructorParameters<typeof Tone.MetalSynth>[0]).connect(master);
  ride.volume.value = -26;
  const rim = new Tone.NoiseSynth({
    noise: { type: "pink" },
    envelope: { attack: 0.001, decay: 0.03, sustain: 0 },
  }).connect(master);
  rim.volume.value = -14;
  const clap = new Tone.NoiseSynth({
    noise: { type: "white" },
    envelope: { attack: 0.002, decay: 0.12, sustain: 0 },
  }).connect(master);
  const perc = new Tone.MembraneSynth({
    pitchDecay: 0.01,
    octaves: 4,
    envelope: { attack: 0.001, decay: 0.1, sustain: 0 },
  }).connect(master);
  perc.volume.value = -6;

  drumSynths = {
    kick: () => kick.triggerAttackRelease("C1", "8n"),
    snare: () => snare.triggerAttackRelease("16n"),
    chat: () => chat.triggerAttackRelease("C6", "32n"),
    ohat: () => ohat.triggerAttackRelease("C6", "8n"),
    ride: () => ride.triggerAttackRelease("C5", "16n"),
    rim: () => rim.triggerAttackRelease("32n"),
    clap: () => clap.triggerAttackRelease("16n"),
    perc: () => perc.triggerAttackRelease("G2", "16n"),
  };

  bassSynth = new Tone.MonoSynth({
    oscillator: { type: "sawtooth" },
    filter: { Q: 3, type: "lowpass", rolloff: -24 },
    envelope: { attack: 0.005, decay: 0.1, sustain: 0.6, release: 0.2 },
    filterEnvelope: { attack: 0.01, decay: 0.2, sustain: 0.3, release: 0.4, baseFrequency: 120, octaves: 3 },
  }).connect(master);
  bassSynth.volume.value = -6;

  sampleGain = new Tone.Gain(0.9).connect(master);
  ready = true;
}

export function setMasterFilter(hz: number) {
  if (master) master.frequency.rampTo(hz, 0.05);
}

export function setBpm(bpm: number) {
  Tone.getTransport().bpm.value = bpm;
}
export function setSwing(amount: number) {
  Tone.getTransport().swing = amount;
  Tone.getTransport().swingSubdivision = "16n";
}

export type Mutes = Partial<Record<DrumRow | "bass" | "sample", boolean>>;
export type Solos = Mutes;

function laneAudible(row: DrumRow | "bass" | "sample", mutes: Mutes, solos: Solos) {
  const anySolo = Object.values(solos).some(Boolean);
  if (anySolo) return !!solos[row];
  return !mutes[row];
}

export type SequencerState = {
  pattern: DrumPattern;
  bassNotes: (number | null)[];
  mutes: Mutes;
  solos: Solos;
};

let scheduled: number[] = [];

export function schedule(state: SequencerState, sampleBuffer?: AudioBuffer) {
  clearSchedule();
  const T = Tone.getTransport();
  const step = "16n";
  const id = T.scheduleRepeat((time) => {
    const pos = T.position.toString().split(":");
    const bar = parseInt(pos[0] || "0");
    const beat = parseInt(pos[1] || "0");
    const sixteenth = Math.floor(parseFloat(pos[2] || "0"));
    const i = ((bar * 4 + beat) * 4 + sixteenth) % 16;
    for (const r of DRUM_ROWS) {
      if (state.pattern[r][i] && laneAudible(r, state.mutes, state.solos)) {
        drumSynths?.[r]();
      }
    }
    const n = state.bassNotes[i];
    if (n != null && laneAudible("bass", state.mutes, state.solos)) {
      bassSynth?.triggerAttackRelease(Tone.Frequency(n, "midi").toFrequency(), "16n", time);
    }
  }, step);
  scheduled.push(id);

  if (sampleBuffer && laneAudible("sample", state.mutes, state.solos)) {
    // Trigger sample loop at bar boundaries
    const id2 = T.scheduleRepeat((time) => {
      if (samplePlayer) {
        samplePlayer.stop();
        samplePlayer.dispose();
      }
      const tb = new Tone.ToneAudioBuffer(sampleBuffer);
      samplePlayer = new Tone.Player(tb).connect(sampleGain!);
      samplePlayer.start(time);
    }, "1m");
    scheduled.push(id2);
  }
}

export function clearSchedule() {
  const T = Tone.getTransport();
  for (const id of scheduled) T.clear(id);
  scheduled = [];
  if (samplePlayer) {
    samplePlayer.stop();
    samplePlayer.dispose();
    samplePlayer = null;
  }
}

export async function playTransport() {
  await initEngine();
  Tone.getTransport().start();
}
export function stopTransport() {
  Tone.getTransport().stop();
  Tone.getTransport().position = 0;
}

// One-shot audition of an AudioBuffer through master chain
let auditionPlayer: Tone.Player | null = null;
export async function auditionBuffer(buffer: AudioBuffer) {
  await initEngine();
  if (auditionPlayer) {
    auditionPlayer.stop();
    auditionPlayer.dispose();
  }
  const tb = new Tone.ToneAudioBuffer(buffer);
  auditionPlayer = new Tone.Player(tb).connect(master!);
  auditionPlayer.start();
}
export function stopAudition() {
  if (auditionPlayer) {
    auditionPlayer.stop();
    auditionPlayer.dispose();
    auditionPlayer = null;
  }
}
