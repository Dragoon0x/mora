import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AlertCircle } from "lucide-react";
import { Link } from "wouter";
import { modelsForKind } from "@/providers/ProviderRegistry";
import { listKeyMeta } from "@/crypto/keyManager";
import { isProviderId, PROVIDER_LABELS, type ProviderId } from "@/types/apiKey";
import type { NodeKind } from "@/types/node";

interface ModelPickerProps {
  kind: NodeKind;
  provider: ProviderId;
  model: string;
  onChange: (provider: ProviderId, model: string) => void;
}

/** Cascading provider → model selector. Warns when the picked provider has no key. */
export function ModelPicker({ kind, provider, model, onChange }: ModelPickerProps): ReactNode {
  const options = useMemo(() => modelsForKind(kind), [kind]);
  const [keyed, setKeyed] = useState<Set<ProviderId>>(new Set());

  useEffect(() => {
    void listKeyMeta().then((rows) => setKeyed(new Set(rows.map((r) => r.provider))));
  }, []);

  const hasKey = keyed.has(provider);
  const selectedKey = `${provider}::${model}`;

  return (
    <div>
      <label className="text-[10px] uppercase tracking-wider text-mora-fg-faint">Model</label>
      <select
        value={selectedKey}
        onChange={(e) => {
          const [p, m] = e.target.value.split("::");
          if (p && m && isProviderId(p)) onChange(p, m);
        }}
        className="mora-input w-full mt-1.5 cursor-pointer"
        aria-label="Model"
      >
        {options.length === 0 ? <option value="">No models available</option> : null}
        {groupByProvider(options).map(({ provider: p, items }) => (
          <optgroup key={p} label={PROVIDER_LABELS[p]}>
            {items.map(({ model: m }) => (
              <option key={`${p}::${m.id}`} value={`${p}::${m.id}`}>
                {m.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      {!hasKey ? (
        <div className="mt-2 text-[11px] text-mora-warn flex items-start gap-1.5">
          <AlertCircle size={12} className="mt-0.5 shrink-0" />
          <span>
            No {PROVIDER_LABELS[provider]} key saved.{" "}
            <Link href="/settings" className="underline hover:text-mora-fg">Add one in Settings</Link>.
          </span>
        </div>
      ) : null}
    </div>
  );
}

function groupByProvider<T extends { provider: ProviderId }>(
  rows: T[],
): { provider: ProviderId; items: T[] }[] {
  const byProv = new Map<ProviderId, T[]>();
  for (const row of rows) {
    const list = byProv.get(row.provider) ?? [];
    list.push(row);
    byProv.set(row.provider, list);
  }
  return Array.from(byProv.entries()).map(([provider, items]) => ({ provider, items }));
}
