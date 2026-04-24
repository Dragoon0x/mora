import type { ReactNode } from "react";
import type { MoraNode, StickyNodeParams } from "@/types/node";
import { useStore } from "@/state/store";
import { cn } from "@/lib/cn";
import { Textarea } from "@/ui/primitives/Input";

const COLORS: { id: StickyNodeParams["color"]; swatch: string }[] = [
  { id: "yellow", swatch: "bg-yellow-300/70" },
  { id: "pink", swatch: "bg-pink-300/70" },
  { id: "green", swatch: "bg-emerald-300/70" },
  { id: "blue", swatch: "bg-sky-300/70" },
  { id: "purple", swatch: "bg-violet-300/70" },
  { id: "neutral", swatch: "bg-mora-fg-muted" },
];

interface Props {
  node: MoraNode<StickyNodeParams>;
}

export function StickyInspector({ node }: Props): ReactNode {
  const updateParams = useStore((s) => s.updateNodeParams);

  return (
    <div className="space-y-3">
      <div>
        <label className="text-[10px] uppercase tracking-wider text-mora-fg-faint">Color</label>
        <div className="mt-1.5 flex items-center gap-1.5">
          {COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => { updateParams(node.id, { color: c.id }); }}
              aria-label={`Set color ${c.id}`}
              className={cn(
                "h-6 w-6 rounded-full border transition-all",
                c.swatch,
                node.params.color === c.id
                  ? "ring-2 ring-mora-accent ring-offset-2 ring-offset-mora-bg-elev border-transparent"
                  : "border-mora-border hover:scale-110",
              )}
            />
          ))}
        </div>
      </div>
      <div>
        <label className="text-[10px] uppercase tracking-wider text-mora-fg-faint">Text</label>
        <Textarea
          value={node.params.text}
          onChange={(e) => { updateParams(node.id, { text: e.target.value }); }}
          placeholder="Note…"
          className="mt-1.5 min-h-[120px]"
        />
      </div>
    </div>
  );
}
