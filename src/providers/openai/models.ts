import type { ModelDescriptor } from "../ProviderAdapter";

export const OPENAI_MODELS: ModelDescriptor[] = [
  {
    id: "gpt-4o",
    label: "GPT-4o",
    capabilities: ["llm-chat"],
    contextWindow: 128_000,
    description: "Flagship multimodal model. Best general-purpose quality.",
  },
  {
    id: "gpt-4o-mini",
    label: "GPT-4o mini",
    capabilities: ["llm-chat"],
    contextWindow: 128_000,
    description: "Fast, cheap. Good for high-volume tasks.",
  },
  {
    id: "gpt-4-turbo",
    label: "GPT-4 Turbo",
    capabilities: ["llm-chat"],
    contextWindow: 128_000,
    description: "Previous flagship; still solid for reasoning-heavy tasks.",
  },
  {
    id: "gpt-image-1",
    label: "gpt-image-1",
    capabilities: ["image-gen", "image-to-image"],
    description: "OpenAI's image generation + editing model.",
  },
  {
    id: "dall-e-3",
    label: "DALL·E 3",
    capabilities: ["image-gen"],
    description: "Prompt-to-image. Strong photoreal + illustration balance.",
  },
];
