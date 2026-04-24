import { useEffect, useState, type ReactNode } from "react";
import type { MoraNode, LLMChatNodeParams } from "@/types/node";
import { isProviderId, type ProviderId } from "@/types/apiKey";
import { useStore } from "@/state/store";
import { Textarea, Input } from "@/ui/primitives/Input";
import { modelsForKind } from "@/providers/ProviderRegistry";
import { listKeyMeta } from "@/crypto/keyManager";
import { AlertCircle } from "lucide-react";
import { Link } from "wouter";

interface Props {
  node: MoraNode<LLMChatNodeParams>;
}

export function LLMChatInspector({ node }: Props): ReactNode {
  const updateParams = useStore((s) => s.updateNodeParams);
  const models = modelsForKind("llm-chat");
  const [keyedProviders, setKeyedProviders] = useState<Set<ProviderId>>(new Set());

  useEffect(() => {
    void listKeyMeta().then((rows) => setKeyedProviders(new Set(rows.map((r) => r.provider))));
  }, []);

  const selectedKey = `${node.params.provider}::${node.params.model}`;
  const hasKey = keyedProviders.has(node.params.provider);

  return (
    <div className="space-y-3">
      <Field label="Model">
        <select
          value={selectedKey}
          onChange={(e) => {
            const [p, m] = e.target.value.split("::");
            if (p && m && isProviderId(p)) updateParams(node.id, { provider: p, model: m });
          }}
          className="mora-input w-full cursor-pointer"
          aria-label="Model"
        >
          {models.map(({ provider, model }) => (
            <option key={`${provider}::${model.id}`} value={`${provider}::${model.id}`}>
              {model.label}
            </option>
          ))}
          {models.length === 0 ? <option value="">No models available</option> : null}
        </select>
        {!hasKey ? (
          <div className="mt-2 text-[11px] text-mora-warn flex items-start gap-1.5">
            <AlertCircle size={12} className="mt-0.5 shrink-0" />
            <span>
              No {node.params.provider} key saved.{" "}
              <Link href="/settings" className="underline hover:text-mora-fg">Add one in Settings</Link>.
            </span>
          </div>
        ) : null}
      </Field>

      <Field label="System prompt">
        <Textarea
          value={node.params.systemPrompt}
          onChange={(e) => { updateParams(node.id, { systemPrompt: e.target.value }); }}
          placeholder="You are a helpful assistant…"
          className="mt-0 min-h-[72px]"
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label={`Temperature · ${node.params.temperature.toFixed(2)}`}>
          <input
            type="range"
            min={0} max={2} step={0.05}
            value={node.params.temperature}
            onChange={(e) => { updateParams(node.id, { temperature: Number(e.target.value) }); }}
            className="w-full accent-[var(--color-mora-accent)]"
            aria-label="Temperature"
          />
        </Field>
        <Field label="Max tokens">
          <Input
            type="number"
            min={16} max={32_000} step={64}
            value={node.params.maxTokens}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (!Number.isNaN(n)) updateParams(node.id, { maxTokens: Math.max(16, Math.min(32_000, n)) });
            }}
            aria-label="Max tokens"
          />
        </Field>
      </div>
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
