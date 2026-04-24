import { describe, expect, it } from "vitest";
import { newProjectId, newNodeId, newEdgeId, newAssetId, newPortId } from "@/lib/id";

describe("id generators", () => {
  it("produces unique ids with the right prefix", () => {
    const ids = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      const id = newNodeId();
      expect(id).toMatch(/^n_[0-9a-z]+$/);
      ids.add(id);
    }
    expect(ids.size).toBe(1000);
  });

  it.each([
    ["project", newProjectId, /^p_[0-9a-z]{12}$/],
    ["node", newNodeId, /^n_[0-9a-z]{10}$/],
    ["edge", newEdgeId, /^e_[0-9a-z]{10}$/],
    ["asset", newAssetId, /^a_[0-9a-z]{14}$/],
    ["port", newPortId, /^pt_[0-9a-z]{6}$/],
  ])("%s id matches expected shape", (_label, fn, re) => {
    expect(fn()).toMatch(re);
  });
});
