import type { ModelDescriptor } from "../ProviderAdapter";

export const REPLICATE_MODELS: ModelDescriptor[] = [
  {
    id: "black-forest-labs/flux-schnell",
    label: "FLUX Schnell (Replicate)",
    capabilities: ["image-gen"],
    description: "Fast FLUX.1 image generation via Replicate.",
  },
  {
    id: "black-forest-labs/flux-dev",
    label: "FLUX Dev (Replicate)",
    capabilities: ["image-gen"],
    description: "Higher-quality FLUX.1 variant.",
  },
  {
    id: "stability-ai/stable-diffusion-3.5-large",
    label: "SD 3.5 Large (Replicate)",
    capabilities: ["image-gen"],
    description: "Stable Diffusion 3.5 large variant.",
  },
  {
    id: "black-forest-labs/flux-kontext-pro",
    label: "FLUX Kontext (Replicate)",
    capabilities: ["image-to-image"],
    description: "Instruction-based image editing.",
  },
  {
    id: "kwaivgi/kling-v2.0",
    label: "Kling v2 (Replicate)",
    capabilities: ["video-gen"],
    description: "Kling v2 text/image-to-video via Replicate.",
  },
];
