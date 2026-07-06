import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";

export const Route = createFileRoute("/projects")({
  head: () => ({
    meta: [{ title: "Saved projects · CHOPSHOP" }],
  }),
  component: ProjectsPage,
});

type SavedProject = {
  id: string;
  name: string;
  bpm: number;
  key: string | null;
  savedAt: number;
};

function ProjectsPage() {
  const [projects, setProjects] = useState<SavedProject[]>([]);

  useEffect(() => {
    const raw = localStorage.getItem("chopshop.projects");
    if (raw) {
      try {
        setProjects(JSON.parse(raw));
      } catch {
        setProjects([]);
      }
    }
  }, []);

  const remove = (id: string) => {
    const next = projects.filter((p) => p.id !== id);
    setProjects(next);
    localStorage.setItem("chopshop.projects", JSON.stringify(next));
    localStorage.removeItem(`chopshop.project.${id}`);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/60">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2">
            <div className="h-6 w-6 rounded bg-primary neon-glow" />
            <span className="font-display text-lg font-bold">CHOPSHOP</span>
          </Link>
          <Link
            to="/studio"
            className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground neon-glow"
          >
            Open Studio
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-12">
        <h1 className="font-display text-3xl font-bold">Saved projects</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Stored locally in your browser. Clear browser data and they're gone.
        </p>

        {projects.length === 0 ? (
          <div className="mt-12 rounded-lg border border-dashed border-border bg-panel/50 p-12 text-center text-sm text-muted-foreground">
            No projects yet. Head into the Studio and hit save.
          </div>
        ) : (
          <div className="mt-8 grid gap-3">
            {projects
              .slice()
              .sort((a, b) => b.savedAt - a.savedAt)
              .map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-lg border border-border bg-panel p-4"
                >
                  <div>
                    <div className="font-display font-semibold">{p.name}</div>
                    <div className="mt-1 font-mono text-xs text-muted-foreground">
                      {p.bpm} BPM · {p.key ?? "—"} · saved{" "}
                      {new Date(p.savedAt).toLocaleString()}
                    </div>
                  </div>
                  <button
                    onClick={() => remove(p.id)}
                    className="rounded-md border border-border p-2 text-muted-foreground hover:text-destructive"
                    aria-label="Delete project"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
          </div>
        )}
      </main>
    </div>
  );
}
