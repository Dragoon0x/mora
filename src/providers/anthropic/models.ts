import type { ModelDescriptor } from "../ProviderAdapter";

export const ANTHROPIC_MODELS: ModelDescriptor[] = [
  {
    id: "claude-sonnet-4-5",
    label: "Claude Sonnet 4.5",
    capabilities: ["llm-chat"],
    contextWindow: 200_000,
    description: "Anthropic's flagship Sonnet — strong reasoning + low latency.",
  },
  {
    id: "claude-opus-4-1",
    label: "Claude Opus 4.1",
    capabilities: ["llm-chat"],
    contextWindow: 200_000,
    description: "Top-tier for the hardest tasks. Slower, more expensive.",
  },
  {
    id: "claude-haiku-4-5",
    label: "Claude Haiku 4.5",
    capabilities: ["llm-chat"],
    contextWindow: 200_000,
    description: "Fast + cheap. Great for high-volume text generation.",
  },
];
