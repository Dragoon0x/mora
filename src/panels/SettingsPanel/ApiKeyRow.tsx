import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Check, Eye, EyeOff, Trash2 } from "lucide-react";
import { Button } from "@/ui/primitives/Button";
import { Input } from "@/ui/primitives/Input";
import type { ProviderId } from "@/types/apiKey";
import { PROVIDER_LABELS } from "@/types/apiKey";
import { loadApiKey, saveApiKey, removeApiKey } from "@/crypto/keyManager";
import { toast } from "@/ui/toast";
import { cn } from "@/lib/cn";

interface ApiKeyRowProps {
  provider: ProviderId;
  unlocked: boolean;
  /** Metadata for this row (presence flag, proxyUrl, createdAt). */
  meta?: { createdAt: number; proxyUrl?: string };
  onChanged: () => void;
  onUnlockRequested: () => void;
}

const PLACEHOLDERS: Record<ProviderId, string> = {
  openai: "sk-proj-…",
  anthropic: "sk-ant-…",
  google: "AIza…",
  fal: "fal-…:…",
  replicate: "r8_…",
};

const HELP: Record<ProviderId, string> = {
  openai: "Get a key at platform.openai.com/api-keys",
  anthropic: "Get a key at console.anthropic.com",
  google: "Get a key at aistudio.google.com",
  fal: "Get a key at fal.ai/dashboard/keys",
  replicate: "Get a key at replicate.com/account/api-tokens — mora also needs a CORS proxy URL (see docs).",
};

export function ApiKeyRow({ provider, unlocked, meta, onChanged, onUnlockRequested }: ApiKeyRowProps): ReactNode {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [proxyUrl, setProxyUrl] = useState(meta?.proxyUrl ?? "");
  const [reveal, setReveal] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { setProxyUrl(meta?.proxyUrl ?? ""); }, [meta?.proxyUrl]);

  const startEdit = useCallback(async (): Promise<void> => {
    if (!unlocked) { onUnlockRequested(); return; }
    // If already set, offer to reveal the existing value.
    if (meta) {
      try {
        const existing = await loadApiKey(provider);
        setValue(existing ?? "");
      } catch (err) {
        toast.error((err as Error).message);
        return;
      }
    } else {
      setValue("");
    }
    setEditing(true);
  }, [unlocked, meta, provider, onUnlockRequested]);

  const save = useCallback(async (): Promise<void> => {
    if (value.trim().length === 0) { toast.error("Paste a key first."); return; }
    setBusy(true);
    try {
      await saveApiKey(provider, value.trim(), provider === "replicate" ? (proxyUrl.trim() || undefined) : undefined);
      toast.success(`${PROVIDER_LABELS[provider]} key saved`);
      setEditing(false);
      setValue("");
      setReveal(false);
      onChanged();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }, [value, proxyUrl, provider, onChanged]);

  const remove = useCallback(async (): Promise<void> => {
    if (!confirm(`Remove your ${PROVIDER_LABELS[provider]} key?`)) return;
    setBusy(true);
    try {
      await removeApiKey(provider);
      toast.success(`${PROVIDER_LABELS[provider]} key removed`);
      onChanged();
    } finally {
      setBusy(false);
    }
  }, [provider, onChanged]);

  const hasKey = meta !== undefined;

  return (
    <div className="mora-card px-3 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <StatusDot on={hasKey} />
          <div className="min-w-0">
            <div className="text-sm font-medium text-mora-fg">{PROVIDER_LABELS[provider]}</div>
            <div className="text-[11px] text-mora-fg-faint truncate">{HELP[provider]}</div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {hasKey ? (
            <>
              <Button variant="ghost" onClick={() => { void startEdit(); }} disabled={busy}>
                Replace
              </Button>
              <Button variant="icon" onClick={() => { void remove(); }} aria-label={`Remove ${PROVIDER_LABELS[provider]} key`} disabled={busy}>
                <Trash2 size={14} />
              </Button>
            </>
          ) : (
            <Button variant="primary" onClick={() => { void startEdit(); }} disabled={busy}>
              {unlocked ? "Add key" : "Unlock to add"}
            </Button>
          )}
        </div>
      </div>

      {editing ? (
        <div className="mt-3 space-y-2">
          <div className="flex items-center gap-1.5">
            <Input
              type={reveal ? "text" : "password"}
              placeholder={PLACEHOLDERS[provider]}
              value={value}
              onChange={(e) => { setValue(e.target.value); }}
              onKeyDown={(e) => { if (e.key === "Enter") void save(); }}
              className="font-mono"
              aria-label={`${PROVIDER_LABELS[provider]} API key`}
            />
            <Button variant="icon" onClick={() => { setReveal((v) => !v); }} aria-label={reveal ? "Hide" : "Reveal"}>
              {reveal ? <EyeOff size={14} /> : <Eye size={14} />}
            </Button>
          </div>
          {provider === "replicate" ? (
            <div>
              <Input
                type="url"
                placeholder="https://your-proxy.workers.dev"
                value={proxyUrl}
                onChange={(e) => { setProxyUrl(e.target.value); }}
                aria-label="Replicate CORS proxy URL"
              />
              <p className="text-[10px] text-mora-fg-faint mt-1">
                Replicate blocks browser CORS. Deploy the 30-line Cloudflare Worker in <code>docs/replicate-proxy-worker.md</code> and paste its URL here.
              </p>
            </div>
          ) : null}
          <div className="flex justify-end gap-2 pt-1">
            <Button onClick={() => { setEditing(false); setValue(""); }}>Cancel</Button>
            <Button variant="primary" onClick={() => { void save(); }} disabled={busy} leadingIcon={<Check size={14} />}>
              {busy ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function StatusDot({ on }: { on: boolean }): ReactNode {
  return (
    <div
      className={cn(
        "h-2 w-2 rounded-full shrink-0",
        on ? "bg-mora-success" : "bg-mora-border-strong",
      )}
      aria-hidden
    />
  );
}
