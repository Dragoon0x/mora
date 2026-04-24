import type { Draft } from "immer";
import type { AppState } from "../store";
import type {
  AgentMessage, AgentMode, AgentThread, AgentToolUseBlock,
  AgentUsage, ApprovalState, AgentUserContent, AgentAssistantContent,
} from "@/types/agent";
import { DEFAULT_AGENT_THREAD } from "@/types/agent";
import { newAssetId } from "@/lib/id";

export interface AgentState {
  thread: AgentThread;
  /** True while the agent is thinking / streaming / running a tool. */
  running: boolean;
}

export interface AgentActions {
  setMode: (mode: AgentMode) => void;
  setModel: (model: string) => void;
  setRunning: (running: boolean) => void;

  appendUserText: (text: string) => AgentMessage;
  appendToolResult: (toolUseId: string, content: string, isError: boolean) => AgentMessage;
  startAssistantMessage: () => AgentMessage;
  appendAssistantText: (msgId: string, delta: string) => void;
  addToolUse: (msgId: string, block: AgentToolUseBlock) => void;
  setToolApproval: (msgId: string, toolUseId: string, approval: ApprovalState) => void;
  setToolResultOnUse: (
    msgId: string,
    toolUseId: string,
    result: { content: string; isError: boolean },
  ) => void;
  setMessageStatus: (msgId: string, status: AgentMessage["status"]) => void;
  setMessageUsage: (msgId: string, usage: AgentUsage) => void;
  addUsage: (usage: AgentUsage) => void;
  clearThread: () => void;

  /** Called by `loadProject` to initialize the thread. */
  _setThreadFromProject: (thread: AgentThread | undefined) => void;
}

export type AgentSlice = AgentState & AgentActions;

type Setter = (recipe: (draft: Draft<AppState>) => void) => void;

function newMsgId(): string { return `m_${newAssetId()}`; }

export function createAgentSlice(set: Setter): AgentSlice {
  return {
    thread: { ...DEFAULT_AGENT_THREAD, messages: [] },
    running: false,

    setMode: (mode) => set((s) => { s.thread.mode = mode; bumpRev(s); }),
    setModel: (model) => set((s) => { s.thread.model = model; bumpRev(s); }),
    setRunning: (running) => set((s) => { s.running = running; }),

    appendUserText: (text) => {
      const msg: AgentMessage = {
        id: newMsgId(),
        role: "user",
        content: [{ type: "text", text }] satisfies AgentUserContent[],
        ts: Date.now(),
      };
      set((s) => { s.thread.messages.push(msg); bumpRev(s); });
      return msg;
    },

    appendToolResult: (toolUseId, content, isError) => {
      // Group consecutive tool_results into the latest user message if it already contains tool_results,
      // per Anthropic's batching convention — else start a new user message.
      let appendedId = "";
      set((s) => {
        const last = s.thread.messages[s.thread.messages.length - 1];
        const block = { type: "tool_result" as const, toolUseId, content, isError };
        if (last?.role === "user" && Array.isArray(last.content) &&
            last.content.every((c) => c.type === "tool_result")) {
          (last.content as AgentUserContent[]).push(block);
          appendedId = last.id;
        } else {
          const msg: AgentMessage = {
            id: newMsgId(),
            role: "user",
            content: [block],
            ts: Date.now(),
          };
          s.thread.messages.push(msg);
          appendedId = msg.id;
        }
        bumpRev(s);
      });
      const state = _getLatest();
      return state?.thread.messages.find((m) => m.id === appendedId) ?? {
        id: appendedId, role: "user", content: [], ts: Date.now(),
      };
    },

    startAssistantMessage: () => {
      const msg: AgentMessage = {
        id: newMsgId(),
        role: "assistant",
        content: [] satisfies AgentAssistantContent[],
        status: "streaming",
        ts: Date.now(),
      };
      set((s) => { s.thread.messages.push(msg); bumpRev(s); });
      return msg;
    },

    appendAssistantText: (msgId, delta) => set((s) => {
      const msg = s.thread.messages.find((m) => m.id === msgId);
      if (msg?.role !== "assistant") return;
      const content = msg.content as AgentAssistantContent[];
      const last = content[content.length - 1];
      if (last?.type === "text") {
        last.text += delta;
      } else {
        content.push({ type: "text", text: delta });
      }
      bumpRev(s);
    }),

    addToolUse: (msgId, block) => set((s) => {
      const msg = s.thread.messages.find((m) => m.id === msgId);
      if (msg?.role !== "assistant") return;
      (msg.content as AgentAssistantContent[]).push(block);
      bumpRev(s);
    }),

    setToolApproval: (msgId, toolUseId, approval) => set((s) => {
      const msg = s.thread.messages.find((m) => m.id === msgId);
      if (msg?.role !== "assistant") return;
      const content = msg.content as AgentAssistantContent[];
      const block = content.find((c): c is AgentToolUseBlock => c.type === "tool_use" && c.toolUseId === toolUseId);
      if (block) { block.approval = approval; bumpRev(s); }
    }),

    setToolResultOnUse: (msgId, toolUseId, result) => set((s) => {
      const msg = s.thread.messages.find((m) => m.id === msgId);
      if (msg?.role !== "assistant") return;
      const content = msg.content as AgentAssistantContent[];
      const block = content.find((c): c is AgentToolUseBlock => c.type === "tool_use" && c.toolUseId === toolUseId);
      if (block) {
        block.result = { ...result, ts: Date.now() };
        bumpRev(s);
      }
    }),

    setMessageStatus: (msgId, status) => set((s) => {
      const msg = s.thread.messages.find((m) => m.id === msgId);
      if (msg) { msg.status = status; bumpRev(s); }
    }),

    setMessageUsage: (msgId, usage) => set((s) => {
      const msg = s.thread.messages.find((m) => m.id === msgId);
      if (msg) { msg.usage = usage; bumpRev(s); }
    }),

    addUsage: (usage) => set((s) => {
      const t = s.thread.totalUsage;
      t.inputTokens += usage.inputTokens;
      t.outputTokens += usage.outputTokens;
      t.cacheReadInputTokens += usage.cacheReadInputTokens ?? 0;
      t.cacheCreationInputTokens += usage.cacheCreationInputTokens ?? 0;
      bumpRev(s);
    }),

    clearThread: () => set((s) => {
      s.thread.messages = [];
      // Keep mode/model/totalUsage across clears.
      bumpRev(s);
    }),

    _setThreadFromProject: (thread) => set((s) => {
      s.thread = thread
        ? { ...DEFAULT_AGENT_THREAD, ...thread, totalUsage: thread.totalUsage }
        : { ...DEFAULT_AGENT_THREAD, messages: [] };
    }),
  };
}

function bumpRev(s: Draft<AppState>): void {
  // Trigger canvas autosave when the thread changes.
  s.revision++;
}

/** Resolved at module init by store.ts to break a circular dep for getLatest access. */
let _getLatest: () => AppState | null = () => null;
export function _wireGetLatest(fn: () => AppState | null): void { _getLatest = fn; }
