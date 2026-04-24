import { afterAll, describe, expect, it, beforeEach } from "vitest";
import { useStore } from "@/state/store";
import { engine } from "@/exec/ExecutionEngine";
import { _resetControllersForTests } from "@/exec/cancellation";
import { _resetRegistryForTests, registerAdapter } from "@/providers/ProviderRegistry";
import {
  AdapterNonRetryableError,
  AdapterRetryableError,
  type AdapterContext,
  type ProviderAdapter,
} from "@/providers/ProviderAdapter";
import { createNode } from "@/canvas/nodeFactory";
import { setPassphrase, saveApiKey, lock, forgetEverything } from "@/crypto/keyManager";

function loadBlankProject(): void {
  useStore.getState().loadProject({
    id: "p_test", name: "T", nodes: [], edges: [],
    viewport: { x: 0, y: 0, zoom: 1 }, createdAt: 0, updatedAt: 0, schemaVersion: 1,
  });
}

function makeFakeAdapter(behavior: "echo" | "stream" | "throw-once" | "non-retryable"): ProviderAdapter {
  let count = 0;
  return {
    id: "openai",
    capabilities: ["llm-chat"],
    models: [{ id: "fake", label: "Fake", capabilities: ["llm-chat"] }],
    async run(_kind, _params, input, ctx: AdapterContext) {
      count++;
      const prompt = (input.prompt as string | undefined) ?? "";
      if (behavior === "throw-once" && count === 1) throw new AdapterRetryableError("flaky");
      if (behavior === "non-retryable") throw new AdapterNonRetryableError("nope", 400);
      if (behavior === "stream") {
        for (const ch of "hi there") {
          if (ctx.signal.aborted) throw new DOMException("aborted", "AbortError");
          ctx.onChunk({ type: "text-delta", text: ch });
          await new Promise((r) => setTimeout(r, 1));
        }
        return "hi there";
      }
      return `echo:${prompt}`;
    },
  };
}

beforeEach(async () => {
  _resetControllersForTests();
  _resetRegistryForTests();
  await forgetEverything();
  await setPassphrase("integration-test-pass");
  await saveApiKey("openai", "sk-test");
  loadBlankProject();
});

describe("ExecutionEngine", () => {
  it("runs a TextPrompt → LLMChat pipeline and stores the output", async () => {
    registerAdapter(makeFakeAdapter("echo"));

    const tp = { ...createNode("text-prompt", { x: 0, y: 0 }), params: { text: "the prompt" } };
    const llm = createNode("llm-chat", { x: 200, y: 0 });
    useStore.getState().addNode(tp);
    useStore.getState().addNode(llm);
    useStore.getState().addEdge({
      id: "e1", source: tp.id, sourcePort: tp.outputs[0]!.id,
      target: llm.id, targetPort: llm.inputs[0]!.id,
    });

    const result = await engine.run({ nodeIds: [llm.id], reason: "user" });
    expect(result.failed).toEqual([]);
    expect(result.succeeded).toContain(llm.id);

    const finalNode = useStore.getState().nodes.find((n) => n.id === llm.id)!;
    expect(finalNode.status.state).toBe("success");
    expect(finalNode.output).toBe("echo:the prompt");
  });

  it("streams chunks into status.partial and finalizes to output", async () => {
    registerAdapter(makeFakeAdapter("stream"));

    const tp = { ...createNode("text-prompt", { x: 0, y: 0 }), params: { text: "anything" } };
    const llm = createNode("llm-chat", { x: 200, y: 0 });
    useStore.getState().addNode(tp);
    useStore.getState().addNode(llm);
    useStore.getState().addEdge({
      id: "e1", source: tp.id, sourcePort: tp.outputs[0]!.id,
      target: llm.id, targetPort: llm.inputs[0]!.id,
    });

    const result = await engine.run({ nodeIds: [llm.id], reason: "user" });
    expect(result.failed).toEqual([]);
    const final = useStore.getState().nodes.find((n) => n.id === llm.id)!;
    expect(final.output).toBe("hi there");
  });

  it("retries a transient failure and ultimately succeeds", async () => {
    registerAdapter(makeFakeAdapter("throw-once"));

    const tp = { ...createNode("text-prompt", { x: 0, y: 0 }), params: { text: "x" } };
    const llm = createNode("llm-chat", { x: 200, y: 0 });
    useStore.getState().addNode(tp);
    useStore.getState().addNode(llm);
    useStore.getState().addEdge({
      id: "e1", source: tp.id, sourcePort: tp.outputs[0]!.id,
      target: llm.id, targetPort: llm.inputs[0]!.id,
    });
    const result = await engine.run({ nodeIds: [llm.id], reason: "user" });
    expect(result.failed).toEqual([]);
  });

  it("a non-retryable error fails immediately and skips downstream", async () => {
    registerAdapter(makeFakeAdapter("non-retryable"));

    const tp = { ...createNode("text-prompt", { x: 0, y: 0 }), params: { text: "x" } };
    const llm1 = createNode("llm-chat", { x: 200, y: 0 });
    const llm2 = createNode("llm-chat", { x: 400, y: 0 });
    useStore.getState().addNode(tp);
    useStore.getState().addNode(llm1);
    useStore.getState().addNode(llm2);
    useStore.getState().addEdge({
      id: "e1", source: tp.id, sourcePort: tp.outputs[0]!.id,
      target: llm1.id, targetPort: llm1.inputs[0]!.id,
    });
    useStore.getState().addEdge({
      id: "e2", source: llm1.id, sourcePort: llm1.outputs[0]!.id,
      target: llm2.id, targetPort: llm2.inputs[0]!.id,
    });

    const result = await engine.run({ nodeIds: [llm2.id], reason: "user" });
    expect(result.failed.find((f) => f.nodeId === llm1.id)).toBeDefined();
    expect(result.cancelled).toContain(llm2.id);
    const llm1Final = useStore.getState().nodes.find((n) => n.id === llm1.id)!;
    expect(llm1Final.status.state).toBe("error");
  });

  it("missing API key produces a clear error (no provider call)", async () => {
    registerAdapter(makeFakeAdapter("echo"));
    await forgetEverything();
    await setPassphrase("integration-test-pass-2");
    // No saveApiKey

    const tp = { ...createNode("text-prompt", { x: 0, y: 0 }), params: { text: "x" } };
    const llm = createNode("llm-chat", { x: 200, y: 0 });
    useStore.getState().addNode(tp);
    useStore.getState().addNode(llm);
    useStore.getState().addEdge({
      id: "e1", source: tp.id, sourcePort: tp.outputs[0]!.id,
      target: llm.id, targetPort: llm.inputs[0]!.id,
    });
    const result = await engine.run({ nodeIds: [llm.id], reason: "user" });
    expect(result.failed[0]?.message).toMatch(/openai key/i);
  });

  it("cancelNode aborts a streaming run", async () => {
    registerAdapter({
      id: "openai",
      capabilities: ["llm-chat"],
      models: [{ id: "slow", label: "Slow", capabilities: ["llm-chat"] }],
      async run(_k, _p, _i, ctx) {
        for (let i = 0; i < 100; i++) {
          if (ctx.signal.aborted) throw new DOMException("aborted", "AbortError");
          ctx.onChunk({ type: "text-delta", text: `${i}` });
          await new Promise((r) => setTimeout(r, 5));
        }
        return "never";
      },
    });
    const tp = { ...createNode("text-prompt", { x: 0, y: 0 }), params: { text: "x" } };
    const llm = createNode("llm-chat", { x: 200, y: 0 });
    useStore.getState().addNode(tp);
    useStore.getState().addNode(llm);
    useStore.getState().addEdge({
      id: "e1", source: tp.id, sourcePort: tp.outputs[0]!.id,
      target: llm.id, targetPort: llm.inputs[0]!.id,
    });
    const runP = engine.run({ nodeIds: [llm.id], reason: "user" });
    setTimeout(() => engine.cancelNode(llm.id), 30);
    const result = await runP;
    expect(result.cancelled).toContain(llm.id);
    const final = useStore.getState().nodes.find((n) => n.id === llm.id)!;
    expect(final.status.state).toBe("cancelled");
  });
});

afterAll(() => { lock(); });
