import { describe, expect, it, beforeEach } from "vitest";
import {
  _resetRegistryForTests, getAdapter, listAdapters, modelsForKind, registerAdapter,
} from "@/providers/ProviderRegistry";
import type { ProviderAdapter } from "@/providers/ProviderAdapter";

function makeAdapter(id: ProviderAdapter["id"], capabilities: ProviderAdapter["capabilities"], models: ProviderAdapter["models"]): ProviderAdapter {
  return {
    id, capabilities, models,
    async run() { return null; },
  };
}

beforeEach(() => { _resetRegistryForTests(); });

describe("ProviderRegistry", () => {
  it("registers and retrieves an adapter", () => {
    const a = makeAdapter("openai", ["llm-chat"], [{ id: "m", label: "M", capabilities: ["llm-chat"] }]);
    registerAdapter(a);
    expect(getAdapter("openai")).toBe(a);
    expect(listAdapters()).toEqual([a]);
  });

  it("modelsForKind collects matching models across adapters", () => {
    registerAdapter(makeAdapter("openai", ["llm-chat"], [
      { id: "gpt-4o", label: "GPT-4o", capabilities: ["llm-chat"] },
    ]));
    registerAdapter(makeAdapter("anthropic", ["llm-chat"], [
      { id: "sonnet", label: "Sonnet", capabilities: ["llm-chat"] },
    ]));
    registerAdapter(makeAdapter("fal", ["image-gen"], [
      { id: "flux", label: "FLUX", capabilities: ["image-gen"] },
    ]));

    const llm = modelsForKind("llm-chat");
    const llmIds = llm.map((r) => `${r.provider}::${r.model.id}`).sort();
    expect(llmIds).toEqual(["anthropic::sonnet", "openai::gpt-4o"]);

    const img = modelsForKind("image-gen");
    expect(img).toEqual([{ provider: "fal", model: expect.objectContaining({ id: "flux" }) }]);
  });

  it("excludes models explicitly marked unavailable", () => {
    registerAdapter(makeAdapter("openai", ["llm-chat"], [
      { id: "m-hidden", label: "Hidden", capabilities: ["llm-chat"], available: false },
      { id: "m-shown", label: "Shown", capabilities: ["llm-chat"] },
    ]));
    const ids = modelsForKind("llm-chat").map((r) => r.model.id);
    expect(ids).toEqual(["m-shown"]);
  });
});
