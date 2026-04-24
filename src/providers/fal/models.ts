import type { ModelDescriptor } from "../ProviderAdapter";

export const FAL_MODELS: ModelDescriptor[] = [
  // --- image gen ---
  {
    id: "fal-ai/flux/schnell",
    label: "FLUX.1 Schnell",
    capabilities: ["image-gen"],
    description: "Ultra-fast image generation from Black Forest Labs.",
  },
  {
    id: "fal-ai/flux/dev",
    label: "FLUX.1 Dev",
    capabilities: ["image-gen"],
    description: "Higher-quality FLUX.1 variant. Slower than Schnell.",
  },
  {
    id: "fal-ai/flux-pro",
    label: "FLUX.1 Pro",
    capabilities: ["image-gen"],
    description: "Premium FLUX variant with top-quality output.",
  },
  {
    id: "fal-ai/stable-diffusion-v35-large",
    label: "Stable Diffusion 3.5 Large",
    capabilities: ["image-gen"],
    description: "Stability AI's SD3.5 Large.",
  },
  // --- image to image ---
  {
    id: "fal-ai/flux/dev/image-to-image",
    label: "FLUX.1 Dev — Image to Image",
    capabilities: ["image-to-image"],
    description: "Remix an existing image with FLUX.1 dev.",
  },
  {
    id: "fal-ai/flux-kontext/dev",
    label: "FLUX Kontext",
    capabilities: ["image-to-image"],
    description: "Instruction-driven image editing with FLUX Kontext.",
  },
  // --- video ---
  {
    id: "fal-ai/kling-video/v2/standard/text-to-video",
    label: "Kling v2 (text-to-video)",
    capabilities: ["video-gen"],
    description: "Kuaishou's Kling v2 video model.",
  },
  {
    id: "fal-ai/kling-video/v2/standard/image-to-video",
    label: "Kling v2 (image-to-video)",
    capabilities: ["video-gen"],
    description: "Animate a still image with Kling v2.",
  },
  {
    id: "fal-ai/runway-gen3/turbo/image-to-video",
    label: "Runway Gen-3 Turbo",
    capabilities: ["video-gen"],
    description: "Runway Gen-3 Turbo image-to-video.",
  },
];
