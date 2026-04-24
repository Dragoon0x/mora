import type { ModelDescriptor } from "../ProviderAdapter";

export const GOOGLE_MODELS: ModelDescriptor[] = [
  {
    id: "gemini-2.5-pro",
    label: "Gemini 2.5 Pro",
    capabilities: ["llm-chat"],
    contextWindow: 1_048_576,
    description: "Google's flagship multimodal model. Large context window.",
  },
  {
    id: "gemini-2.5-flash",
    label: "Gemini 2.5 Flash",
    capabilities: ["llm-chat"],
    contextWindow: 1_048_576,
    description: "Fast, cheap. Good default for most tasks.",
  },
  {
    id: "imagen-4.0-generate-001",
    label: "Imagen 4",
    capabilities: ["image-gen"],
    description: "Google's image model — photoreal + typographic strength.",
  },
  {
    id: "imagen-3.0-generate-002",
    label: "Imagen 3",
    capabilities: ["image-gen"],
    description: "Previous flagship; still strong and slightly cheaper.",
  },
  {
    id: "veo-2.0-generate-001",
    label: "Veo 2",
    capabilities: ["video-gen"],
    description: "Prompt-to-video and image-to-video (5–8s clips).",
  },
];
