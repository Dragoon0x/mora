import type { ReactNode } from "react";
import type { ImageToImageNodeParams, MoraNode } from "@/types/node";
import { useStore } from "@/state/store";
import { ModelPicker } from "./shared/ModelPicker";

interface Props {
  node: MoraNode<ImageToImageNodeParams>;
}

export function ImageToImageInspector({ node }: Props): ReactNode {
  const updateParams = useStore((s) => s.updateNodeParams);

  return (
    <div className="space-y-3">
      <ModelPicker
        kind="image-to-image"
        provider={node.params.provider}
        model={node.params.model}
        onChange={(p, m) => { updateParams(node.id, { provider: p, model: m }); }}
      />

      <div>
        <label className="text-[10px] uppercase tracking-wider text-mora-fg-faint">
          Strength · {node.params.strength.toFixed(2)}
        </label>
        <input
          type="range"
          min={0} max={1} step={0.05}
          value={node.params.strength}
          onChange={(e) => { updateParams(node.id, { strength: Number(e.target.value) }); }}
          className="w-full mt-1.5 accent-[var(--color-mora-accent)]"
          aria-label="Strength"
        />
      </div>

      <p className="text-[11px] text-mora-fg-muted leading-snug">
        Connect an upstream <span className="text-mora-fg">image</span> and a text{" "}
        <span className="text-mora-fg">instruction</span> describing the edit.
      </p>
    </div>
  );
}
