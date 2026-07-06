import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import WaveSurfer from "wavesurfer.js";
import RegionsPlugin from "wavesurfer.js/dist/plugins/regions.js";
import {
  Play, Square, Upload, Star, Shuffle, Download, Save,
  Sparkles, Music, Repeat, Rewind, FastForward, ChevronDown,
  MousePointer2, Pencil, SlidersHorizontal, Grid3x3, Clock,
  Waves, Volume2, Rotate3d, Scissors,
} from "lucide-react";
import JSZip from "jszip";
import fileSaver from "file-saver";
const { saveAs } = fileSaver;
import midiPkg from "@tonejs/midi";
const { Midi } = midiPkg;
import * as Tone from "tone";
import logoAsset from "@/assets/dnb-chopshop-logo.png.asset.json";

import { useStudio } from "@/lib/audio/store";
import {
  detectTransients, estimateTempo, estimateKey, buildSlices,
} from "@/lib/audio/analysis";
import { generateVariations, bufferToWav } from "@/lib/audio/variations";
import {
  DNB_PRESETS, BASS_PRESETS, DRUM_ROWS, type DrumRow,
} from "@/lib/audio/presets";
import {
  initEngine, setBpm, setSwing, setMasterFilter, schedule,
  clearSchedule, playTransport, stopTransport, auditionBuffer, stopAudition,
} from "@/lib/audio/engine";

const VARIATION_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  "v-straight": SlidersHorizontal,
  "v-chopped": Grid3x3,
  "v-half": Clock,
  "v-double": Waves,
  "v-reverse": Rewind,
  "v-pitch": Sparkles,
  "v-stutter": SlidersHorizontal,
};

export default function Studio() {
  const s = useStudio();
  const [analyzing, setAnalyzing] = useState(false);
  const [showUpload, setShowUpload] = useState(true);
  const [rightsChecked, setRightsChecked] = useState(false);
  const [projectName, setProjectName] = useState("Untitled Chop");
  const [tool, setTool] = useState<"select" | "pencil" | "edit">("select");
  const [mood, setMood] = useState({ energy: 0.7, darkness: 0.5, space: 0.5 });
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const waveRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WaveSurfer | null>(null);

  useEffect(() => {
    if (!waveRef.current || !s.audioBuffer) return;
    if (wsRef.current) { wsRef.current.destroy(); wsRef.current = null; }
    const ws = WaveSurfer.create({
      container: waveRef.current,
      waveColor: "oklch(0.82 0.22 145 / 0.75)",
      progressColor: "oklch(0.82 0.22 145 / 1)",
      cursorColor: "oklch(0.72 0.24 340)",
      height: 180,
      barWidth: 2,
      barGap: 1,
      barRadius: 1,
      normalize: true,
    });
    const regions = ws.registerPlugin(RegionsPlugin.create());
    ws.loadBlob(bufferToWav(s.audioBuffer));
    ws.on("ready", () => {
      s.transientTimes.forEach((t, idx) => {
        regions.addRegion({
          start: t, end: t + 0.005,
          color: idx % 4 === 0 ? "oklch(0.78 0.19 55 / 0.9)" : "oklch(0.82 0.22 145 / 0.9)",
          drag: false, resize: false,
        });
      });
    });
    wsRef.current = ws;
    return () => { ws.destroy(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.audioBuffer, s.transientTimes]);

  const handleFile = useCallback(async (file: File) => {
    if (!rightsChecked) return;
    setAnalyzing(true);
    setShowUpload(false);
    try {
      const arr = await file.arrayBuffer();
      const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const buf = await ctx.decodeAudioData(arr.slice(0));
      s.setFile(file.name, buf);
      await new Promise((r) => setTimeout(r, 30));
      const trans = detectTransients(buf);
      const times = trans.map((t) => t.time);
      const bpm = estimateTempo(trans);
      const key = estimateKey(buf);
      const slices = buildSlices(buf, trans);
      s.setAnalysis(times, slices, bpm, key);
      const vars = await generateVariations(buf, slices);
      s.setVariations(vars);
    } catch (e) {
      console.error(e);
      alert("Could not decode this file. Try WAV, MP3, or FLAC.");
      setShowUpload(true);
    } finally {
      setAnalyzing(false);
    }
  }, [rightsChecked, s]);

  const togglePlay = useCallback(async () => {
    await initEngine();
    setBpm(s.bpm); setSwing(s.swing); setMasterFilter(s.masterFilter);
    const selected = s.variations.find((v) => v.id === s.selectedVariationId);
    if (!s.playing) {
      schedule({ pattern: s.drumPattern, bassNotes: s.bassNotes, mutes: s.mutes, solos: s.solos }, selected?.buffer);
      await playTransport();
      s.setPlaying(true);
    } else {
      stopTransport(); clearSchedule(); s.setPlaying(false);
    }
  }, [s]);

  const stop = () => { stopTransport(); clearSchedule(); s.setPlaying(false); };

  useEffect(() => { setBpm(s.bpm); }, [s.bpm]);
  useEffect(() => { setSwing(s.swing); }, [s.swing]);
  useEffect(() => { setMasterFilter(s.masterFilter); }, [s.masterFilter]);

  useEffect(() => {
    if (!s.playing) return;
    const selected = s.variations.find((v) => v.id === s.selectedVariationId);
    schedule({ pattern: s.drumPattern, bassNotes: s.bassNotes, mutes: s.mutes, solos: s.solos }, selected?.buffer);
  }, [s.drumPattern, s.bassNotes, s.mutes, s.solos, s.selectedVariationId, s.playing, s.variations]);

  useEffect(() => {
    if (!s.playing) return;
    const id = setInterval(() => {
      const pos = Tone.getTransport().position.toString().split(":");
      const bar = parseInt(pos[0] || "0"); const beat = parseInt(pos[1] || "0");
      const sixteenth = Math.floor(parseFloat(pos[2] || "0"));
      s.setCurrentStep(((bar * 4 + beat) * 4 + sixteenth) % 16);
    }, 40);
    return () => clearInterval(id);
  }, [s.playing]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === "Space") { e.preventDefault(); togglePlay(); }
      if (e.key === "r" || e.key === "R") s.randomizeDrums();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [togglePlay, s]);

  const save = () => {
    if (!s.fileName) { alert("Load a sample first."); return; }
    const id = crypto.randomUUID();
    const project = { id, name: projectName, bpm: s.bpm, key: s.key, savedAt: Date.now() };
    const listRaw = localStorage.getItem("chopshop.projects");
    const list = listRaw ? JSON.parse(listRaw) : [];
    list.push(project);
    localStorage.setItem("chopshop.projects", JSON.stringify(list));
    localStorage.setItem(`chopshop.project.${id}`, JSON.stringify({
      fileName: s.fileName, bpm: s.bpm, key: s.key,
      drumPattern: s.drumPattern, bassNotes: s.bassNotes,
      activePresetId: s.activePresetId, activeBassId: s.activeBassId, swing: s.swing,
    }));
    alert("Project saved.");
  };

  const exportStems = async () => {
    if (!s.audioBuffer) return;
    const zip = new JSZip();
    s.slices.forEach((sl, i) => {
      const chunk = new AudioBuffer({
        length: Math.max(1, Math.floor((sl.end - sl.start) * s.audioBuffer!.sampleRate)),
        numberOfChannels: s.audioBuffer!.numberOfChannels,
        sampleRate: s.audioBuffer!.sampleRate,
      });
      const srate = s.audioBuffer!.sampleRate;
      for (let c = 0; c < s.audioBuffer!.numberOfChannels; c++) {
        const slice = s.audioBuffer!.getChannelData(c).slice(Math.floor(sl.start * srate), Math.floor(sl.end * srate));
        chunk.copyToChannel(slice, c);
      }
      zip.file(`slice_${String(i).padStart(3, "0")}_${sl.kind}.wav`, bufferToWav(chunk));
    });
    for (const v of s.variations) zip.file(`variation_${v.kind}.wav`, bufferToWav(v.buffer));
    const blob = await zip.generateAsync({ type: "blob" });
    saveAs(blob, `${projectName.replace(/\s+/g, "_")}_stems.zip`);
  };

  const exportMidi = () => {
    const midi = new Midi();
    midi.header.setTempo(s.bpm);
    const drumTrack = midi.addTrack(); drumTrack.name = "Drums";
    const drumNotes: Record<DrumRow, number> = {
      kick: 36, snare: 38, chat: 42, ohat: 46, ride: 51, rim: 37, clap: 39, perc: 41,
    };
    DRUM_ROWS.forEach((r) => {
      s.drumPattern[r].forEach((on, i) => {
        if (on) drumTrack.addNote({ midi: drumNotes[r], time: (i * 60) / (s.bpm * 4), duration: 60 / (s.bpm * 8), velocity: 0.9 });
      });
    });
    const bassTrack = midi.addTrack(); bassTrack.name = "Bass";
    s.bassNotes.forEach((n, i) => {
      if (n != null) bassTrack.addNote({ midi: n, time: (i * 60) / (s.bpm * 4), duration: 60 / (s.bpm * 4), velocity: 0.9 });
    });
    const bytes = new Uint8Array(midi.toArray());
    const ab = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(ab).set(bytes);
    const blob = new Blob([ab], { type: "audio/midi" });
    saveAs(blob, `${projectName.replace(/\s+/g, "_")}.mid`);
  };

  const auditionSlice = (start: number, end: number) => {
    if (!s.audioBuffer) return;
    const sr = s.audioBuffer.sampleRate;
    const chunk = new AudioBuffer({
      length: Math.max(1, Math.floor((end - start) * sr)),
      numberOfChannels: s.audioBuffer.numberOfChannels,
      sampleRate: sr,
    });
    for (let c = 0; c < s.audioBuffer.numberOfChannels; c++) {
      const d = s.audioBuffer.getChannelData(c).slice(Math.floor(start * sr), Math.floor(end * sr));
      chunk.copyToChannel(d, c);
    }
    stopAudition();
    auditionBuffer(chunk);
  };

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      <div className="mx-auto max-w-[520px] px-3 py-3 space-y-3">
        {/* Header */}
        <header className="flex items-center gap-2">
          <Link to="/" className="flex-1 flex items-center">
            <img
              src={logoAsset.url}
              alt="DNB Chopshop — Drum & Bass Sampler"
              className="h-28 w-auto drop-shadow-[0_6px_20px_rgba(0,0,0,0.7)]"
            />
          </Link>
          <div className="relative">
            <ToolbarBtn onClick={() => setFileMenuOpen(!fileMenuOpen)}>
              FILE <ChevronDown className="h-3 w-3 ml-1" />
            </ToolbarBtn>
            {fileMenuOpen && (
              <div className="absolute right-0 top-full mt-1 z-40 min-w-[160px] rounded-md border border-border bg-popover shadow-xl">
                <MenuItem onClick={() => { setShowUpload(true); setFileMenuOpen(false); }}>Load sample…</MenuItem>
                <Link to="/projects" className="block px-3 py-2 text-xs hover:bg-accent">Projects</Link>
              </div>
            )}
          </div>
          <ToolbarBtn onClick={save}>SAVE</ToolbarBtn>
          <div className="relative">
            <ToolbarBtn onClick={() => setExportMenuOpen(!exportMenuOpen)}>EXPORT</ToolbarBtn>
            {exportMenuOpen && (
              <div className="absolute right-0 top-full mt-1 z-40 min-w-[180px] rounded-md border border-border bg-popover shadow-xl">
                <MenuItem onClick={() => { exportStems(); setExportMenuOpen(false); }}>Stems + loops (.zip)</MenuItem>
                <MenuItem onClick={() => { exportMidi(); setExportMenuOpen(false); }}>Drums + bass (.mid)</MenuItem>
              </div>
            )}
          </div>
        </header>

        {/* Transport */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={togglePlay}
            disabled={!s.audioBuffer}
            className="flex items-center gap-1.5 rounded-md border border-primary/60 bg-panel px-3 py-2 text-xs font-bold uppercase text-primary hover:bg-primary/10 disabled:opacity-30"
          >
            <Play className="h-3.5 w-3.5" fill="currentColor" /> PLAY
          </button>
          <button onClick={stop} className="flex items-center gap-1.5 rounded-md border border-border bg-panel px-3 py-2 text-xs font-bold uppercase text-foreground/80 hover:bg-accent">
            <Square className="h-3 w-3" fill="currentColor" /> STOP
          </button>
          <button className="rounded-md border border-border bg-panel p-2 text-primary hover:bg-accent">
            <Rewind className="h-3.5 w-3.5" fill="currentColor" />
          </button>
          <button className="rounded-md border border-border bg-panel px-2.5 py-2 text-[10px] font-bold uppercase text-foreground/80 hover:bg-accent">FF</button>
          <button className="rounded-md border border-border bg-panel px-2.5 py-2 text-[10px] font-bold uppercase text-foreground/80 hover:bg-accent">
            <Repeat className="h-3 w-3 inline mr-1" />LOOP
          </button>
          <div className="ml-auto flex items-center gap-1.5">
            <input
              type="number"
              value={s.bpm}
              onChange={(e) => s.setBpm(parseInt(e.target.value) || 0)}
              className="w-14 rounded-md border border-border bg-panel px-2 py-2 text-right font-mono text-sm font-bold text-primary outline-none focus:border-primary"
            />
            <span className="text-[10px] font-bold uppercase text-muted-foreground">SWING</span>
            <input
              type="number"
              value={Math.round(s.swing * 100)}
              onChange={(e) => s.setSwing((parseInt(e.target.value) || 0) / 100)}
              className="w-12 rounded-md border border-border bg-panel px-2 py-2 text-right font-mono text-xs font-bold text-primary outline-none focus:border-primary"
            />
            <span className="text-[10px] text-muted-foreground -ml-1">%</span>
          </div>
        </div>

        {/* Upload + Slice tools + Variations */}
        <div className="grid grid-cols-[130px_1fr] gap-3">
          <div className="space-y-3">
            <button
              onClick={() => setShowUpload(true)}
              className="w-full rounded-md border border-border bg-panel p-3 text-left hover:border-primary/60"
            >
              <div className="font-display text-[10px] font-bold uppercase tracking-wider">Upload Sample</div>
              <div className="mt-1 font-mono text-[9px] text-muted-foreground">.wav, .mp3, .aiff, .flac</div>
            </button>

            <div className="rounded-md border border-border bg-panel p-2.5">
              <div className="font-display text-[10px] font-bold uppercase tracking-wider mb-2">Slice Tools</div>
              <div className="flex items-center gap-1.5">
                <ToolBtn active={tool === "select"} onClick={() => setTool("select")}><MousePointer2 className="h-3.5 w-3.5" /></ToolBtn>
                <ToolBtn active={tool === "pencil"} onClick={() => setTool("pencil")}><Pencil className="h-3.5 w-3.5" /></ToolBtn>
                <button
                  onClick={() => setTool("edit")}
                  className={`flex-1 rounded border px-2 py-1.5 text-[10px] font-bold uppercase ${tool === "edit" ? "border-primary bg-primary/20 text-primary" : "border-border bg-background/40 text-muted-foreground"}`}
                >EDIT</button>
              </div>
            </div>

            <div className="rounded-md border border-border bg-panel p-2.5">
              <div className="font-display text-[10px] font-bold uppercase tracking-wider mb-2">Variations</div>
              <div className="space-y-1.5">
                {s.variations.length === 0 && (
                  <p className="font-mono text-[9px] text-muted-foreground">Load a sample.</p>
                )}
                {s.variations.map((v) => {
                  const Icon = VARIATION_ICONS[v.id] ?? SlidersHorizontal;
                  const active = s.selectedVariationId === v.id;
                  const fav = s.favorites.has(v.id);
                  return (
                    <div key={v.id} className="flex items-center gap-1">
                      <button
                        onClick={() => { stopAudition(); auditionBuffer(v.buffer); s.selectVariation(v.id); }}
                        className={`flex h-7 w-7 items-center justify-center rounded border ${active ? "border-primary bg-primary/20 text-primary" : "border-border bg-background/40 text-primary/70"}`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </button>
                      <div className={`flex-1 rounded border px-2 py-1 text-[9px] font-bold uppercase tracking-wide ${active ? "border-primary/60 bg-primary/10 text-foreground" : "border-border bg-background/40 text-foreground/80"}`}>
                        {v.label.replace(/[-\s]/g, "-").toUpperCase()}
                      </div>
                      <button
                        onClick={() => s.toggleFavorite(v.id)}
                        className={`flex h-6 w-6 items-center justify-center rounded ${fav ? "text-[color:var(--magenta)]" : "text-muted-foreground"}`}
                      >
                        <Star className="h-3 w-3" fill={fav ? "currentColor" : "none"} />
                      </button>
                      <button className="rounded border border-[color:var(--magenta)]/50 bg-[color:var(--magenta)]/10 px-1.5 py-0.5 text-[9px] font-bold text-[color:var(--magenta)]">A/B</button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Waveform column */}
          <div className="space-y-3">
            <div className="rounded-md border border-border bg-panel p-2">
              <div ref={waveRef} className="min-h-[180px] w-full">
                {!s.audioBuffer && (
                  <div className="flex h-[180px] items-center justify-center font-mono text-[10px] text-muted-foreground">
                    No sample loaded.
                  </div>
                )}
              </div>
              {s.slices.length > 0 && (
                <div className="mt-1 flex gap-1 overflow-x-auto">
                  {s.slices.slice(0, 16).map((sl, i) => (
                    <div key={sl.id} className="flex flex-col items-center min-w-[18px]">
                      <div className={`h-3 w-3 rounded-full border ${i % 4 === 0 ? "border-[color:var(--orange)] text-[color:var(--orange)]" : "border-primary text-primary"} flex items-center justify-center font-mono text-[7px]`}>
                        {(i % 4) + 1}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-md border border-border bg-panel p-2">
              <div className="mb-1.5 flex items-center justify-between">
                <div className="font-display text-[10px] font-bold uppercase tracking-wider">Slice Strip</div>
                <div className="flex gap-1">
                  <MiniBtn>AUDITION</MiniBtn>
                  <MiniBtn>FAVORITE</MiniBtn>
                </div>
              </div>
              <div className="flex gap-1 overflow-x-auto pb-1">
                {s.slices.length === 0 && (
                  <div className="flex-1 py-3 text-center font-mono text-[9px] text-muted-foreground">No slices yet.</div>
                )}
                {s.slices.slice(0, 20).map((sl, i) => (
                  <button
                    key={sl.id}
                    onClick={() => auditionSlice(sl.start, sl.end)}
                    className={`shrink-0 flex h-10 w-10 items-center justify-center rounded border ${i === 0 ? "border-[color:var(--orange)] bg-[color:var(--orange)]/20" : "border-border bg-background/60 hover:border-primary/60"}`}
                    aria-label={`Slice ${i + 1}`}
                  >
                    <svg viewBox="0 0 32 20" className="h-6 w-8">
                      <path
                        d={sliceWavePath(sl.end - sl.start, i)}
                        stroke={i === 0 ? "oklch(0.78 0.19 55)" : "oklch(0.82 0.22 145)"}
                        strokeWidth="1"
                        fill="none"
                      />
                    </svg>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Arrangement timeline */}
        <div className="rounded-md border border-border bg-panel p-2.5">
          <div className="mb-2 flex items-center justify-between">
            <div className="font-display text-[10px] font-bold uppercase tracking-wider">Arrangement Timeline</div>
            <div className="font-mono text-[9px] text-muted-foreground">8/16 BAR</div>
          </div>
          <div className="space-y-1">
            {["CHOP", "DRUM", "BASS", "TEXT"].map((label, ri) => (
              <div key={label} className="flex items-center gap-2">
                <div className="w-14 flex items-center gap-1.5 font-display text-[9px] font-bold uppercase text-foreground/80">
                  {ri === 0 ? <Scissors className="h-3 w-3 text-primary" /> :
                   ri === 1 ? <Grid3x3 className="h-3 w-3 text-primary" /> :
                   ri === 2 ? <Waves className="h-3 w-3 text-primary" /> :
                   <Rotate3d className="h-3 w-3 text-primary" />}
                  {label}
                </div>
                <div className="relative flex-1 h-6 rounded bg-background/60 overflow-hidden">
                  {ri === 0 && (
                    <div className="absolute inset-y-0.5 left-0 right-1 rounded bg-primary/30 border border-primary/50" />
                  )}
                  {ri === 1 && (
                    <div className="absolute inset-y-0.5 left-[35%] w-[20%] rounded bg-[color:var(--orange)]/40 border border-[color:var(--orange)]/60" />
                  )}
                  {ri === 2 && (
                    <>
                      <div className="absolute inset-y-0.5 left-[45%] w-[15%] rounded bg-[color:var(--orange)]/40 border border-[color:var(--orange)]/60" />
                      <div className="absolute inset-y-0.5 right-1 w-[10%] rounded bg-[color:var(--orange)]/40 border border-[color:var(--orange)]/60" />
                    </>
                  )}
                  {[0, 25, 50, 75].map((p) => (
                    <div key={p} className="absolute inset-y-0 w-px bg-border/60" style={{ left: `${p}%` }} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Preset + FX + Mood */}
        <div className="grid grid-cols-[1fr_auto_auto] gap-3">
          <div className="rounded-md border border-border bg-panel p-2.5">
            <div className="font-display text-[10px] font-bold uppercase tracking-wider mb-2">DNB Preset Picker</div>
            <div className="font-mono text-[8px] uppercase text-muted-foreground mb-1">Kits</div>
            <div className="space-y-0.5 max-h-32 overflow-y-auto">
              {DNB_PRESETS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => s.setPreset(p.id)}
                  className={`w-full text-left px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wide ${s.activePresetId === p.id ? "bg-primary/20 text-primary" : "text-foreground/80 hover:bg-accent"}`}
                >
                  {p.name}
                </button>
              ))}
            </div>
            <div className="font-mono text-[8px] uppercase text-muted-foreground mt-2 mb-1">Bass</div>
            <div className="space-y-0.5">
              {BASS_PRESETS.map((b) => (
                <button
                  key={b.id}
                  onClick={() => s.setBassPreset(b.id)}
                  className={`w-full text-left px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wide ${s.activeBassId === b.id ? "bg-[color:var(--orange)]/20 text-[color:var(--orange)]" : "text-foreground/80 hover:bg-accent"}`}
                >
                  {b.name}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-md border border-border bg-panel p-2.5 w-[130px]">
            <div className="font-display text-[10px] font-bold uppercase tracking-wider mb-2">FX Panel</div>
            <div className="space-y-2.5">
              <FxRow label="FILTER" color="primary" value={s.masterFilter} min={200} max={20000} onChange={(v) => s.setMasterFilter(v)} display="LP/HP" />
              <FxRow label="DRIVE" color="orange" value={0} min={0} max={100} onChange={() => {}} />
              <FxRow label="REVERB" color="orange" value={30} min={0} max={100} onChange={() => {}} />
              <FxRow label="DELAY" color="orange" value={20} min={0} max={100} onChange={() => {}} />
            </div>
          </div>

          <div className="rounded-md border border-border bg-panel p-2.5 w-[130px]">
            <div className="font-display text-[10px] font-bold uppercase tracking-wider mb-2">Mood Controls</div>
            <MoodSlider label="ENERGY" color="primary" value={mood.energy} onChange={(v) => setMood({ ...mood, energy: v })} />
            <MoodSlider label="DARKNESS" color="magenta" value={mood.darkness} onChange={(v) => setMood({ ...mood, darkness: v })} />
            <MoodSlider label="SPACE" color="magenta" value={mood.space} onChange={(v) => setMood({ ...mood, space: v })} />
          </div>
        </div>

        {/* Drum sequencer */}
        <SeqPanel title="16-Step Drum Sequencer" onMute={() => {}} onSolo={() => {}}>
          <div className="grid grid-cols-16 gap-1">
            {Array.from({ length: 16 }).map((_, i) => {
              const on = DRUM_ROWS.some((r) => s.drumPattern[r][i]);
              const isCurrent = s.playing && s.currentStep === i;
              return (
                <MPCPad
                  key={i}
                  on={on}
                  color="primary"
                  current={isCurrent}
                  onClick={() => s.toggleStep("kick", i)}
                />
              );
            })}
          </div>
          <button
            onClick={s.randomizeDrums}
            className="mt-2 w-full flex items-center justify-center gap-1.5 rounded border border-border bg-background/40 py-1.5 text-[10px] font-bold uppercase text-muted-foreground hover:text-foreground"
          >
            <Shuffle className="h-3 w-3" /> Randomize
          </button>
        </SeqPanel>

        {/* Bass sequencer */}
        <SeqPanel title="16-Step Bass Sequencer" onMute={() => {}} onSolo={() => {}}>
          <div className="grid grid-cols-16 gap-1">
            {s.bassNotes.map((n, i) => {
              const isCurrent = s.playing && s.currentStep === i;
              return (
                <MPCPad
                  key={i}
                  on={n != null}
                  color="orange"
                  current={isCurrent}
                  onClick={() => s.setBassNote(i, n == null ? 33 : null)}
                />
              );
            })}
          </div>
        </SeqPanel>

        {/* Texture lane */}
        <SeqPanel title="One-Pad / Texture Lane" onMute={() => {}} onSolo={() => {}}>
          <div className="grid grid-cols-16 gap-1">
            {Array.from({ length: 16 }).map((_, i) => {
              const active = i === 0 || i === 8 || i === 12;
              return (
                <MPCPad key={i} on={active} color="orange" onClick={() => {}} />
              );
            })}
          </div>
        </SeqPanel>


        {/* Texture lane */}
        <SeqPanel title="One-Pad / Texture Lane" onMute={() => {}} onSolo={() => {}}>
          <div className="grid grid-cols-16 gap-1">
            {Array.from({ length: 16 }).map((_, i) => {
              const active = i === 0 || i === 8 || i === 12;
              return (
                <div
                  key={i}
                  className={`aspect-square rounded-md border ${active ? "border-[color:var(--orange)] bg-[color:var(--orange)]/30" : "border-border bg-background/60"}`}
                />
              );
            })}
          </div>
        </SeqPanel>

        <footer className="pt-2 pb-4 flex items-start gap-2 text-[10px] text-muted-foreground/80">
          <Music className="h-3 w-3 mt-0.5 shrink-0" />
          <span>You are responsible for clearing any third-party copyrights in samples you upload. CHOPSHOP does not grant rights to uploaded material.</span>
        </footer>
      </div>

      {showUpload && (
        <UploadModal
          rightsChecked={rightsChecked}
          setRightsChecked={setRightsChecked}
          onFile={handleFile}
          onClose={() => setShowUpload(false)}
        />
      )}


      {analyzing && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-background/80 backdrop-blur">
          <div className="text-center">
            <Sparkles className="mx-auto h-8 w-8 animate-pulse text-primary" />
            <p className="mt-3 font-mono text-xs text-muted-foreground uppercase">Analyzing waveform…</p>
          </div>
        </div>
      )}
    </div>
  );
}

function sliceWavePath(len: number, seed: number): string {
  const points: string[] = [];
  const n = 12;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 32;
    const amp = 8 * Math.abs(Math.sin((i + seed * 3) * 0.9)) * (0.5 + Math.min(1, len));
    const y = 10 - amp / 2;
    const y2 = 10 + amp / 2;
    points.push(`M${x},${y}L${x},${y2}`);
  }
  return points.join(" ");
}

function ToolbarBtn({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center rounded-md border border-border bg-panel px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-foreground/90 hover:bg-accent"
    >
      {children}
    </button>
  );
}

function MenuItem({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="block w-full text-left px-3 py-2 text-xs hover:bg-accent">{children}</button>
  );
}

function ToolBtn({ children, active, onClick }: { children: React.ReactNode; active?: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex h-8 w-8 items-center justify-center rounded border ${active ? "border-primary bg-primary/20 text-primary" : "border-border bg-background/40 text-muted-foreground hover:text-foreground"}`}
    >
      {children}
    </button>
  );
}

function MiniBtn({ children }: { children: React.ReactNode }) {
  return (
    <button className="rounded border border-border bg-background/40 px-1.5 py-0.5 text-[8px] font-bold uppercase text-muted-foreground">
      {children}
    </button>
  );
}

function FxRow({ label, color, value, min, max, onChange, display }: {
  label: string; color: "primary" | "orange"; value: number; min: number; max: number;
  onChange: (v: number) => void; display?: string;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  const ringColor = color === "primary" ? "oklch(0.82 0.22 145)" : "oklch(0.78 0.19 55)";
  return (
    <div className="flex items-center gap-2">
      <div
        className="relative h-8 w-8 rounded-full border-2 flex items-center justify-center"
        style={{ borderColor: ringColor, boxShadow: `0 0 8px ${ringColor}55` }}
      >
        <div
          className="absolute w-0.5 h-3 top-1 origin-bottom rounded-full"
          style={{ background: ringColor, transform: `translateY(0) rotate(${(pct - 50) * 2.7}deg)` }}
        />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[9px] font-bold uppercase text-foreground/80">{label}</div>
        <input
          type="range" min={min} max={max} value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="w-full h-1"
          style={{ accentColor: ringColor }}
        />
        {display && <div className="flex justify-between text-[7px] font-mono text-muted-foreground -mt-0.5"><span>LP</span><span>HP</span></div>}
      </div>
    </div>
  );
}

function MoodSlider({ label, color, value, onChange }: {
  label: string; color: "primary" | "magenta"; value: number; onChange: (v: number) => void;
}) {
  const c = color === "primary" ? "oklch(0.82 0.22 145)" : "oklch(0.72 0.24 340)";
  return (
    <div className="mb-3">
      <div className="text-[9px] font-bold uppercase text-foreground/80 mb-1">{label}</div>
      <input
        type="range" min={0} max={1} step={0.01} value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-1.5 rounded-full"
        style={{ accentColor: c }}
      />
    </div>
  );
}

function SeqPanel({ title, children, onMute, onSolo }: {
  title: string; children: React.ReactNode; onMute: () => void; onSolo: () => void;
}) {
  return (
    <div className="rounded-md border border-border bg-panel p-2.5">
      <div className="mb-2 flex items-center justify-between">
        <div className="font-display text-[10px] font-bold uppercase tracking-wider">{title}</div>
        <div className="flex gap-1">
          <button onClick={onMute} className="rounded border border-border bg-background/40 px-2 py-0.5 text-[9px] font-bold uppercase text-muted-foreground hover:text-foreground">MUTE</button>
          <button onClick={onSolo} className="rounded border border-border bg-background/40 px-2 py-0.5 text-[9px] font-bold uppercase text-muted-foreground hover:text-foreground">SOLO</button>
        </div>
      </div>
      {children}
    </div>
  );
}

function MPCPad({ on, color, current, onClick }: {
  on: boolean; color: "primary" | "orange"; current?: boolean; onClick: () => void;
}) {
  const c = color === "primary" ? "oklch(0.82 0.22 145)" : "oklch(0.78 0.19 55)";
  return (
    <button
      onClick={onClick}
      className={`relative aspect-square rounded-md border transition active:scale-95 ${
        on ? "border-transparent" : "border-border/70"
      } ${current ? "ring-1 ring-[color:var(--magenta)]" : ""}`}
      style={
        on
          ? {
              background: `radial-gradient(circle at 50% 30%, ${c} 0%, color-mix(in oklab, ${c} 55%, black) 55%, color-mix(in oklab, ${c} 25%, black) 100%)`,
              boxShadow: `0 0 10px ${c}88, inset 0 -2px 4px rgba(0,0,0,0.5), inset 0 1px 1px rgba(255,255,255,0.15)`,
            }
          : {
              background: "linear-gradient(180deg, oklch(0.26 0.012 160) 0%, oklch(0.19 0.012 160) 100%)",
              boxShadow: "inset 0 -1px 2px rgba(0,0,0,0.4), inset 0 1px 1px rgba(255,255,255,0.04)",
            }
      }
      aria-label={on ? "Active step" : "Inactive step"}
    >
      <span
        className="absolute left-1/2 top-[3px] h-[3px] w-[3px] -translate-x-1/2 rounded-full"
        style={{ background: on ? c : "oklch(0.35 0.012 160)", boxShadow: on ? `0 0 4px ${c}` : "none" }}
      />
    </button>
  );
}


function UploadModal({
  rightsChecked, setRightsChecked, onFile, onClose,
}: {
  rightsChecked: boolean;
  setRightsChecked: (b: boolean) => void;
  onFile: (f: File) => void;
  onClose?: () => void;
}) {
  const [drag, setDrag] = useState(false);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 backdrop-blur p-4">
      <div className="w-full max-w-md rounded-lg border border-primary/30 bg-panel p-6 neon-glow">
        <div className="flex items-start justify-between">
          <h2 className="font-display text-xl font-bold uppercase tracking-tight">Load a sample</h2>
          {onClose && <button onClick={onClose} className="text-muted-foreground hover:text-foreground text-xs">✕</button>}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">WAV, MP3, AIFF, or FLAC. Processed in your browser.</p>

        <label className="mt-4 flex cursor-pointer items-start gap-2 rounded border border-border bg-background/40 p-3 text-[11px] text-muted-foreground">
          <input
            type="checkbox"
            checked={rightsChecked}
            onChange={(e) => setRightsChecked(e.target.checked)}
            className="mt-0.5 accent-primary"
          />
          <span>I confirm I own or have the rights to use this audio, and I'm solely responsible for clearing any third-party copyrights. CHOPSHOP does not grant rights to uploaded material.</span>
        </label>

        <label
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault(); setDrag(false);
            const f = e.dataTransfer.files[0]; if (f) onFile(f);
          }}
          className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-8 text-center transition ${
            !rightsChecked ? "cursor-not-allowed border-border/40 opacity-40"
            : drag ? "border-primary bg-primary/5" : "border-border hover:border-primary"
          }`}
        >
          <Upload className="h-8 w-8 text-primary" />
          <span className="mt-2 text-sm font-medium">
            {rightsChecked ? "Drop file or click to browse" : "Confirm rights to enable upload"}
          </span>
          <input
            type="file"
            accept=".wav,.mp3,.aiff,.aif,.flac,audio/*"
            className="hidden"
            disabled={!rightsChecked}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); }}
          />
        </label>
      </div>
    </div>
  );
}
