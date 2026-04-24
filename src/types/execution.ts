export interface RunRequest {
  nodeIds: string[];     // [] = run all
  reason: "user" | "agent" | "auto";
}

export interface RunHandle {
  runId: string;
  cancel: () => void;
  done: Promise<RunResult>;
}

export interface RunResult {
  runId: string;
  succeeded: string[];
  failed: { nodeId: string; message: string }[];
  cancelled: string[];
  startedAt: number;
  finishedAt: number;
}
