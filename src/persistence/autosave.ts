import { saveProject } from "./projectsRepo";
import type { Project } from "@/types/project";
import { log } from "@/lib/logger";

export interface Autosaver {
  schedule: (project: Project) => void;
  flush: () => Promise<void>;
  dispose: () => void;
}

export interface AutosaverOptions {
  /** Debounce window in ms. Defaults to 500. */
  debounceMs?: number;
  /** Hard ceiling on how long an edit can sit unsaved. Defaults to 5000. */
  maxWaitMs?: number;
  /** Called whenever a save completes successfully. */
  onSaved?: (project: Project) => void;
  /** Called when a save fails. */
  onError?: (err: unknown) => void;
}

export function createAutosaver(opts: AutosaverOptions = {}): Autosaver {
  const debounceMs = opts.debounceMs ?? 500;
  const maxWaitMs = opts.maxWaitMs ?? 5000;

  let pending: Project | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let firstScheduledAt = 0;
  let inflight: Promise<void> | null = null;
  let disposed = false;

  const flushNow = async (): Promise<void> => {
    if (!pending || disposed) return;
    const toSave = pending;
    pending = null;
    if (timer) { clearTimeout(timer); timer = null; }
    firstScheduledAt = 0;
    inflight = (async () => {
      try {
        await saveProject(toSave);
        opts.onSaved?.(toSave);
      } catch (err) {
        log.error("autosave failed", err);
        opts.onError?.(err);
      } finally {
        inflight = null;
      }
    })();
    await inflight;
  };

  const schedule = (project: Project): void => {
    if (disposed) return;
    pending = project;
    if (firstScheduledAt === 0) firstScheduledAt = Date.now();

    if (timer) clearTimeout(timer);
    const elapsed = Date.now() - firstScheduledAt;
    const wait = Math.min(debounceMs, Math.max(0, maxWaitMs - elapsed));
    timer = setTimeout(() => { void flushNow(); }, wait);
  };

  const flush = async (): Promise<void> => {
    if (timer) { clearTimeout(timer); timer = null; }
    if (pending) await flushNow();
    if (inflight) await inflight;
  };

  const dispose = (): void => {
    disposed = true;
    if (timer) { clearTimeout(timer); timer = null; }
    pending = null;
  };

  return { schedule, flush, dispose };
}
