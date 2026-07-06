import { createFileRoute, Link } from "@tanstack/react-router";
import { Waves, Scissors, Music4, Zap, Shield } from "lucide-react";
import logoAsset from "@/assets/dnb-chopshop-logo.png.asset.json";

export const Route = createFileRoute("/")({
  component: Landing,
});

function Landing() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/60">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2">
            <img src={logoAsset.url} alt="DNB Chopshop" className="h-20 w-auto" />
          </Link>
          <nav className="flex items-center gap-6 text-sm text-muted-foreground">
            <Link to="/projects" className="hover:text-foreground">Projects</Link>
            <Link
              to="/studio"
              className="rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground neon-glow hover:opacity-90"
            >
              Open Studio
            </Link>
          </nav>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 opacity-40">
          <div className="absolute -left-32 top-24 h-96 w-96 rounded-full bg-primary/30 blur-[120px]" />
          <div className="absolute right-0 top-40 h-96 w-96 rounded-full bg-[color:var(--magenta)]/30 blur-[120px]" />
        </div>
        <div className="relative mx-auto max-w-5xl px-6 pt-24 pb-16 text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border/60 bg-panel/50 px-3 py-1 text-xs font-mono uppercase tracking-widest text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--lime)]" />
            v0.1 · in-browser audio engine
          </div>
          <h1 className="font-display text-5xl font-bold leading-[1.05] tracking-tight md:text-7xl">
            Old samples in.
            <br />
            <span className="bg-gradient-to-r from-[color:var(--neon)] to-[color:var(--magenta)] bg-clip-text text-transparent">
              Drum & bass out.
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            Drop a dusty loop. CHOPSHOP finds the transients, suggests chops,
            spins up half-time and Amen-break ideas, and lets you build the
            beat in one screen. No plugins. No account required.
          </p>
          <div className="mt-10 flex items-center justify-center gap-3">
            <Link
              to="/studio"
              className="rounded-md bg-primary px-6 py-3 font-semibold text-primary-foreground neon-glow transition hover:scale-[1.02]"
            >
              Upload a sample →
            </Link>
            <a
              href="#features"
              className="rounded-md border border-border bg-panel px-6 py-3 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              See how it works
            </a>
          </div>
        </div>

        <div className="mx-auto max-w-5xl px-6 pb-24">
          <FakeWaveform />
        </div>
      </section>

      <section id="features" className="border-t border-border/60 bg-panel/30">
        <div className="mx-auto grid max-w-6xl gap-6 px-6 py-20 md:grid-cols-3">
          {[
            { icon: Waves, title: "Auto-analyze", body: "Transient detection, tempo estimate, key guess. Runs in your browser." },
            { icon: Scissors, title: "Smart chops", body: "Snap-to-transient slices, 7 loop variations, A/B compare on tap." },
            { icon: Music4, title: "DnB kits", body: "Amen, liquid, jungle, neuro, rollers, dark minimal — 160–176 BPM." },
            { icon: Zap, title: "Fast workflow", body: "Every chop has a play button. Keyboard-first. No enterprise chrome." },
            { icon: Shield, title: "You own it", body: "Nothing leaves your machine unless you save. Rights stay with you." },
            { icon: Waves, title: "Export ready", body: "WAV stems, mix bounce, MIDI patterns for drums and bass." },
          ].map((f) => (
            <div key={f.title} className="rounded-lg border border-border bg-panel p-6">
              <f.icon className="h-6 w-6 text-primary" />
              <h3 className="mt-4 font-display text-lg font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-border/60">
        <div className="mx-auto max-w-6xl px-6 py-8 text-xs text-muted-foreground">
          <p>
            CHOPSHOP is a creative tool. You are solely responsible for clearing
            any third-party copyrights in samples you upload. Uploading a sample
            does not make it royalty-free.
          </p>
        </div>
      </footer>
    </div>
  );
}

function FakeWaveform() {
  const bars = Array.from({ length: 120 }, (_, i) => {
    const t = i / 120;
    const v = Math.abs(Math.sin(t * 12) * 0.6 + Math.sin(t * 3.1) * 0.4);
    return Math.max(0.08, v);
  });
  return (
    <div className="rounded-xl border border-border bg-panel p-6 neon-glow">
      <div className="mb-3 flex items-center justify-between font-mono text-xs text-muted-foreground">
        <span>demo_break_170bpm.wav</span>
        <span className="text-[color:var(--lime)]">170 BPM · A min</span>
      </div>
      <div className="flex h-32 items-center gap-[2px]">
        {bars.map((v, i) => (
          <div
            key={i}
            style={{ height: `${v * 100}%` }}
            className={`w-full rounded-sm ${
              i < 40 ? "bg-primary" : i < 80 ? "bg-[color:var(--magenta)]" : "bg-[color:var(--lime)]"
            } opacity-80`}
          />
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2 font-mono text-[10px] uppercase text-muted-foreground">
        {["Straight", "Chopped", "Half-time", "Double-time", "Reversed", "Pitch +5", "Stutter"].map((t) => (
          <span key={t} className="rounded border border-border px-2 py-1">{t}</span>
        ))}
      </div>
    </div>
  );
}
