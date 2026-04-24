import type { ReactNode } from "react";
import type { ImageGenNodeParams, MoraNode } from "@/types/node";
import { useStore } from "@/state/store";
import { Input } from "@/ui/primitives/Input";
import { ModelPicker } from "./shared/ModelPicker";
import { modelsForKind } from "@/providers/ProviderRegistry";

const SIZES = ["1024x1024", "1024x1792", "1792x1024", "1536x1024", "1024x1536"] as const;

interface Props {
  node: MoraNode<ImageGenNodeParams>;
}

export function ImageGenInspector({ node }: Props): ReactNode {
  const updateParams = useStore((s) => s.updateNodeParams);

  return (
    <div className="space-y-3">
      <ModelPicker
        kind="image-gen"
        provider={node.params.provider}
        model={node.params.model}
        onChange={(p, m) => { updateParams(node.id, { provider: p, model: m }); }}
      />

      <Field label="Size / aspect">
        <select
          value={node.params.size}
          onChange={(e) => { updateParams(node.id, { size: e.target.value }); }}
          className="mora-input w-full cursor-pointer"
        >
          {SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </Field>

      <Field label="Seed (optional)">
        <Input
          type="number"
          placeholder="random"
          value={node.params.seed ?? ""}
          onChange={(e) => {
            const val = e.target.value === "" ? undefined : Number(e.target.value);
            updateParams(node.id, { seed: Number.isFinite(val ?? NaN) ? val : undefined });
          }}
        />
      </Field>

      <p className="text-[11px] text-mora-fg-muted leading-snug">
        Connect a text prompt to the left input. Runs produce one image per run.
      </p>

      {modelsForKind("image-gen").length === 0 ? (
        <p className="text-[11px] text-mora-error">No image-gen providers registered.</p>
      ) : null}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }): ReactNode {
  return (
    <div>
      <label className="text-[10px] uppercase tracking-wider text-mora-fg-faint">{label}</label>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}
