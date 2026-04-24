import { describe, expect, it, beforeEach } from "vitest";
import { useStore } from "@/state/store";
import type { AgentToolUseBlock } from "@/types/agent";

beforeEach(() => {
  useStore.getState().unloadProject();
  useStore.getState().loadProject({
    id: "p_agent_test", name: "AT", nodes: [], edges: [],
    viewport: { x: 0, y: 0, zoom: 1 },
    createdAt: 0, updatedAt: 0, schemaVersion: 2,
  });
});

describe("agentSlice", () => {
  it("appendUserText adds a user text message", () => {
    const msg = useStore.getState().appendUserText("hello");
    expect(msg.role).toBe("user");
    const msgs = useStore.getState().thread.messages;
    expect(msgs.length).toBe(1);
    expect(msgs[0]?.content).toEqual([{ type: "text", text: "hello" }]);
  });

  it("startAssistantMessage + appendAssistantText builds up text deltas", () => {
    const asst = useStore.getState().startAssistantMessage();
    useStore.getState().appendAssistantText(asst.id, "he");
    useStore.getState().appendAssistantText(asst.id, "llo");
    useStore.getState().appendAssistantText(asst.id, " world");
    const msg = useStore.getState().thread.messages.find((m) => m.id === asst.id)!;
    expect(msg.role).toBe("assistant");
    expect(msg.content).toEqual([{ type: "text", text: "hello world" }]);
  });

  it("addToolUse appends a tool_use block to the assistant message", () => {
    const asst = useStore.getState().startAssistantMessage();
    useStore.getState().addToolUse(asst.id, {
      type: "tool_use",
      toolUseId: "t1",
      name: "read_canvas",
      input: {},
      approval: "auto",
    });
    const msg = useStore.getState().thread.messages.find((m) => m.id === asst.id)!;
    expect(msg.content[0]).toMatchObject({ type: "tool_use", toolUseId: "t1", name: "read_canvas" });
  });

  it("setToolApproval updates approval state", () => {
    const asst = useStore.getState().startAssistantMessage();
    useStore.getState().addToolUse(asst.id, {
      type: "tool_use", toolUseId: "t1", name: "create_node", input: {}, approval: "pending",
    });
    useStore.getState().setToolApproval(asst.id, "t1", "approved");
    const msg = useStore.getState().thread.messages.find((m) => m.id === asst.id)!;
    const block = (msg.content as AgentToolUseBlock[])[0]!;
    expect(block.approval).toBe("approved");
  });

  it("setToolResultOnUse attaches a result to the tool_use", () => {
    const asst = useStore.getState().startAssistantMessage();
    useStore.getState().addToolUse(asst.id, {
      type: "tool_use", toolUseId: "t1", name: "create_node", input: {}, approval: "auto",
    });
    useStore.getState().setToolResultOnUse(asst.id, "t1", { content: "ok", isError: false });
    const msg = useStore.getState().thread.messages.find((m) => m.id === asst.id)!;
    const block = (msg.content as AgentToolUseBlock[])[0]!;
    expect(block.result?.content).toBe("ok");
    expect(block.result?.isError).toBe(false);
  });

  it("appendToolResult batches consecutive tool_results into one user message", () => {
    useStore.getState().startAssistantMessage();
    // First tool_result: a new user message
    useStore.getState().appendToolResult("t1", "one", false);
    // Second tool_result: batched into the same user message
    useStore.getState().appendToolResult("t2", "two", false);
    const msgs = useStore.getState().thread.messages;
    const user = msgs.find((m) => m.role === "user")!;
    expect(user.content.length).toBe(2);
  });

  it("addUsage accumulates into the thread-wide totalUsage", () => {
    useStore.getState().addUsage({ inputTokens: 100, outputTokens: 50 });
    useStore.getState().addUsage({ inputTokens: 20, outputTokens: 30, cacheReadInputTokens: 5 });
    const t = useStore.getState().thread.totalUsage;
    expect(t.inputTokens).toBe(120);
    expect(t.outputTokens).toBe(80);
    expect(t.cacheReadInputTokens).toBe(5);
  });

  it("clearThread removes messages but preserves mode/model/totalUsage", () => {
    useStore.getState().setMode("auto");
    useStore.getState().appendUserText("one");
    useStore.getState().addUsage({ inputTokens: 10, outputTokens: 10 });
    useStore.getState().clearThread();
    const t = useStore.getState().thread;
    expect(t.messages).toEqual([]);
    expect(t.mode).toBe("auto");
    expect(t.totalUsage.inputTokens).toBe(10);
  });

  it("setMode / setModel change thread preferences", () => {
    useStore.getState().setMode("plan");
    useStore.getState().setModel("claude-haiku-4-5");
    expect(useStore.getState().thread.mode).toBe("plan");
    expect(useStore.getState().thread.model).toBe("claude-haiku-4-5");
  });

  it("loadProject restores the thread from the project doc", () => {
    useStore.getState().unloadProject();
    useStore.getState().loadProject({
      id: "p_thread_restore", name: "R", nodes: [], edges: [],
      viewport: { x: 0, y: 0, zoom: 1 }, createdAt: 0, updatedAt: 0, schemaVersion: 2,
      agentThread: {
        mode: "auto", model: "claude-opus-4-1", messages: [],
        totalUsage: { inputTokens: 11, outputTokens: 22, cacheReadInputTokens: 3, cacheCreationInputTokens: 0 },
      },
    });
    const t = useStore.getState().thread;
    expect(t.mode).toBe("auto");
    expect(t.totalUsage.inputTokens).toBe(11);
  });
});
