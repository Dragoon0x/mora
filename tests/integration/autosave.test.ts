import { describe, expect, it, vi } from "vitest";
import { createAutosaver } from "@/persistence/autosave";
import { createProject, getProject } from "@/persistence/projectsRepo";

describe("autosave", () => {
  it("debounces multiple schedule() calls into a single write", async () => {
    const project = await createProject("Auto");
    const onSaved = vi.fn();
    const saver = createAutosaver({ debounceMs: 30, onSaved });

    for (let i = 0; i < 5; i++) {
      saver.schedule({ ...project, name: `v${i}`, updatedAt: Date.now() });
      await new Promise((r) => setTimeout(r, 5));
    }
    await saver.flush();
    expect(onSaved).toHaveBeenCalledTimes(1);
    const stored = await getProject(project.id);
    expect(stored!.name).toBe("v4");
    saver.dispose();
  });

  it("flush forces a pending write to disk immediately", async () => {
    const project = await createProject("Flush");
    const saver = createAutosaver({ debounceMs: 5_000 });
    saver.schedule({ ...project, name: "right-now" });
    await saver.flush();
    const stored = await getProject(project.id);
    expect(stored!.name).toBe("right-now");
    saver.dispose();
  });

  it("dispose() prevents subsequent writes", async () => {
    const project = await createProject("Disposed");
    const onSaved = vi.fn();
    const saver = createAutosaver({ debounceMs: 10, onSaved });
    saver.dispose();
    saver.schedule({ ...project, name: "shouldnt-save" });
    await new Promise((r) => setTimeout(r, 30));
    expect(onSaved).not.toHaveBeenCalled();
  });
});
