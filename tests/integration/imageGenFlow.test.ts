import { describe, expect, it, beforeEach, afterAll } from "vitest";
import { useStore } from "@/state/store";
import { engine } from "@/exec/ExecutionEngine";
import { _resetControllersForTests } from "@/exec/cancellation";
import { _resetRegistryForTests, registerAdapter } from "@/providers/ProviderRegistry";
import type {
  AdapterContext, ProviderAdapter, ResolvedInputs,
} from "@/providers/ProviderAdapter";
import { createNode } from "@/canvas/nodeFactory";
import { forgetEverything, lock, saveApiKey, setPassphrase } from "@/crypto/keyManager";
import { getAsset } from "@/persistence/assetsRepo";

function makeImageAdapter(): ProviderAdapter {
  return {
    id: "openai",
    capabilities: ["image-gen"],
    models: [{ id: "fake-img", label: "Fake", capabilities: ["image-gen"] }],
    async run(_k: string, _p: unknown, input: ResolvedInputs, ctx: AdapterContext): Promise<unknown> {
      const prompt = typeof input.prompt === "string" ? input.prompt : "";
      const bytes = new TextEncoder().encode(`bytes-for:${prompt}`);
      const blob = new Blob([bytes], { type: "image/png" });
      const id = await ctx.saveAsset(blob, { mime: "image/png", width: 64, height: 64 });
      return id;
    },
  };
}

beforeEach(async () => {
  _resetControllersForTests();
  _resetRegistryForTests();
  await forgetEverything();
  await setPassphrase("image-gen-test-pass");
  await saveApiKey("openai", "sk-test");
  useStore.getState().loadProject({
    id: "p_img_test", name: "ImgTest", nodes: [], edges: [],
    viewport: { x: 0, y: 0, zoom: 1 }, createdAt: 0, updatedAt: 0, schemaVersion: 1,
  });
});

afterAll(() => { lock(); });

describe("Image-gen end-to-end", () => {
  it("runs text-prompt → image-gen and persists a generated asset", async () => {
    registerAdapter(makeImageAdapter());

    const tp = { ...createNode("text-prompt", { x: 0, y: 0 }), params: { text: "a turquoise fox" } };
    const ig = createNode("image-gen", { x: 200, y: 0 });
    useStore.getState().addNode(tp);
    useStore.getState().addNode(ig);
    useStore.getState().addEdge({
      id: "e1",
      source: tp.id, sourcePort: tp.outputs[0]!.id,
      target: ig.id, targetPort: ig.inputs.find((p) => p.id === "prompt")!.id,
    });

    const result = await engine.run({ nodeIds: [ig.id], reason: "user" });
    expect(result.failed).toEqual([]);
    const finalNode = useStore.getState().nodes.find((n) => n.id === ig.id)!;
    expect(finalNode.status.state).toBe("success");
    expect(typeof finalNode.output).toBe("string");
    expect(finalNode.assetIds?.length).toBe(1);

    const asset = await getAsset(finalNode.output as string);
    expect(asset).toBeDefined();
    expect(asset!.mime).toBe("image/png");
    expect(asset!.projectId).toBe("p_img_test");
    const back = await asset!.blob.text();
    expect(back).toBe("bytes-for:a turquoise fox");
  });
});
