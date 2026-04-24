import type { AgentToolName } from "@/types/agent";
import { WRITE_TOOLS } from "@/types/agent";
import type { AgentTool } from "./types";
import { readCanvasTool } from "./readCanvas";
import { readNodeOutputTool } from "./readNodeOutput";
import { createNodeTool } from "./createNode";
import { setNodeParamTool } from "./setNodeParam";
import { connectNodesTool } from "./connectNodes";
import { deleteEdgeTool, deleteNodeTool } from "./deleteNode";
import { runAllTool, runNodeTool } from "./runNode";
import { waitForTool } from "./waitFor";

export const ALL_TOOLS: Record<AgentToolName, AgentTool> = {
  read_canvas: readCanvasTool,
  read_node_output: readNodeOutputTool,
  create_node: createNodeTool,
  set_node_param: setNodeParamTool,
  connect_nodes: connectNodesTool,
  delete_node: deleteNodeTool,
  delete_edge: deleteEdgeTool,
  run_node: runNodeTool,
  run_all: runAllTool,
  wait_for: waitForTool,
};

/** Filter the tools the model is offered given the current mode. */
export function toolDefinitionsFor(mode: "assist" | "auto" | "plan"): AgentTool["def"][] {
  if (mode === "plan") {
    // In Plan mode, only expose read-only tools so the model builds a proposal without side effects.
    return Object.entries(ALL_TOOLS)
      .filter(([name]) => !WRITE_TOOLS.has(name as AgentToolName))
      .map(([, t]) => t.def);
  }
  return Object.values(ALL_TOOLS).map((t) => t.def);
}

export function getTool(name: AgentToolName): AgentTool | undefined {
  return ALL_TOOLS[name];
}

export { WRITE_TOOLS };
export type { AgentTool };
