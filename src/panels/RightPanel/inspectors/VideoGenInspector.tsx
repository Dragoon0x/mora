import type { ReactNode } from "react";
import type { MoraNode, VideoGenNodeParams } from "@/types/node";
import { useStore } from "@/state/store";
import { Input } from "@/ui/primitives/Input";
import { ModelPicker } from "./shared/ModelPicker";

const ASPECTS: VideoGenNodeParams["aspect"][] = ["16:9", "9:16", "1:1"];

interface Props {
  node: MoraNode<VideoGenNodeParams>;
}

export function VideoGenInspector({ node }: Props): ReactNode {
  const updateParams = useStore((s) => s.updateNodeParams);

  return (
    <div className="space-y-3">
      <ModelPicker
        kind="video-gen"
        provider={node.params.provider}
        model={node.params.model}
        onChange={(p, m) => { updateParams(node.id, { provider: p, model: m }); }}
      />

      <div className="grid grid-cols-2 gap-3">
        <Field label="Duration (s)">
          <Input
            type="number"
            min={1} max={16} step={1}
            value={node.params.durationSec}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (!Number.isNaN(n)) updateParams(node.id, { durationSec: Math.max(1, Math.min(16, n)) });
            }}
          />
        </Field>
        <Field label="Aspect">
          <select
            value={node.params.aspect}
            onChange={(e) => {
              const v = e.target.value;
              const aspect = (ASPECTS as readonly string[]).includes(v) ? (v as VideoGenNodeParams["aspect"]) : "16:9";
              updateParams(node.id, { aspect });
            }}
            className="mora-input w-full cursor-pointer"
          >
            {ASPECTS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </Field>
      </div>

      <p className="text-[11px] text-mora-fg-muted leading-snug">
        Some models need a prompt, others an image, some both. Connect what the model expects.
        Video generation can take a minute — the progress bar reflects the provider's queue.
      </p>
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
