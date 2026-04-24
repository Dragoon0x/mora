import type { MoraNode } from "./node";
import type { MoraEdge } from "./edge";
import type { AgentThread } from "./agent";

export interface Viewport { x: number; y: number; zoom: number }

export const CURRENT_PROJECT_SCHEMA_VERSION = 2;

export interface Project {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  nodes: MoraNode[];
  edges: MoraEdge[];
  viewport: Viewport;
  schemaVersion: number;
  /** Optional — present once the user has interacted with the agent in this project. */
  agentThread?: AgentThread;
}

export interface ProjectSummary {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  nodeCount: number;
}
