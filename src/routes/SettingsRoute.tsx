import { type ReactNode, useCallback, useEffect, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, Lock, LockOpen, AlertTriangle, Trash2 } from "lucide-react";
import { Button } from "@/ui/primitives/Button";
import { Tooltip, TooltipProvider } from "@/ui/primitives/Tooltip";
import { getStorageEstimate, requestPersistentStorage } from "@/persistence/db";
import { countOrphans, gcAllOrphans } from "@/persistence/assetsRepo";
import { PROVIDER_IDS, type ProviderId } from "@/types/apiKey";
import { toast } from "@/ui/toast";
import { usePassphraseStore } from "@/state/passphraseStore";
import { listKeyMeta, forgetEverything } from "@/crypto/keyManager";
import { ApiKeyRow } from "@/panels/SettingsPanel/ApiKeyRow";
import { PassphraseDialog } from "@/panels/SettingsPanel/PassphraseDialog";
import { cn } from "@/lib/cn";

interface KeyMeta { createdAt: number; proxyUrl?: string }

export function SettingsRoute(): ReactNode {
  const [estimate, setEstimate] = useState<{ usage: number; quota: number } | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [keyMeta, setKeyMeta] = useState<Partial<Record<ProviderId, KeyMeta>>>({});
  const status = usePassphraseStore((s) => s.status);
  const lock = usePassphraseStore((s) => s.lock);
  const init = usePassphraseStore((s) => s.init);
  const [dialogOpen, setDialogOpen] = useState(false);

  const refreshKeys = useCallback(async (): Promise<void> => {
    const rows = await listKeyMeta();
    const map: Partial<Record<ProviderId, KeyMeta>> = {};
    for (const r of rows) {
      map[r.provider] = { createdAt: r.createdAt, ...(r.proxyUrl ? { proxyUrl: r.proxyUrl } : {}) };
    }
    setKeyMeta(map);
  }, []);

  const [orphans, setOrphans] = useState<{ count: number; bytes: number } | null>(null);
  const [cleaning, setCleaning] = useState(false);

  const refreshOrphans = useCallback(async (): Promise<void> => {
    try { setOrphans(await countOrphans()); }
    catch { setOrphans(null); }
  }, []);

  useEffect(() => {
    void init();
    void refreshKeys();
    void refreshOrphans();
    void getStorageEstimate().then(setEstimate);
    const storage = (globalThis.navigator as Navigator | undefined)?.storage;
    if (storage && typeof storage.persisted === "function") {
      void storage.persisted().then(setPersisted);
    }
  }, [init, refreshKeys, refreshOrphans]);

  const handleCleanup = useCallback(async (): Promise<void> => {
    setCleaning(true);
    try {
      const res = await gcAllOrphans();
      toast.success(`Freed ${fmtBytes(res.bytesReclaimed)} (${res.orphansRemoved} asset${res.orphansRemoved === 1 ? "" : "s"})`);
      await refreshOrphans();
      const est = await getStorageEstimate();
      setEstimate(est);
    } catch (err) {
      toast.error(`Cleanup failed: ${(err as Error).message}`);
    } finally {
      setCleaning(false);
    }
  }, [refreshOrphans]);

  const handlePersist = async (): Promise<void> => {
    const ok = await requestPersistentStorage();
    setPersisted(ok);
    if (ok) toast.success("Persistent storage enabled");
    else toast.info("Browser declined persistent storage");
  };

  const handleForget = useCallback(async (): Promise<void> => {
    if (!confirm("Remove ALL API keys and reset your passphrase? This cannot be undone.")) return;
    await forgetEverything();
    await refreshKeys();
    await init();
    toast.success("Everything cleared");
  }, [refreshKeys, init]);

  const unlocked = status === "unlocked";

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-mora-bg text-mora-fg">
        <header className="border-b border-mora-border bg-mora-bg-elev/60 backdrop-blur sticky top-0 z-10">
          <div className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Tooltip content="Back to projects">
                <Link href="/" className="mora-btn-icon" aria-label="Back">
                  <ArrowLeft size={16} />
                </Link>
              </Tooltip>
              <h1 className="text-lg font-semibold tracking-tight">Settings</h1>
            </div>
            <LockBadge status={status} onLock={lock} onUnlock={() => { setDialogOpen(true); }} />
          </div>
        </header>

        <main className="max-w-3xl mx-auto px-6 py-8 space-y-6">
          <Section
            title="API keys"
            description="mora calls AI providers directly from your browser. Add keys to enable each provider. Keys are encrypted on this device — they never leave it."
          >
            {!unlocked ? (
              <div className="mora-card p-4 text-sm flex items-start gap-3 border-mora-accent/30 bg-mora-accent-soft/30">
                <Lock size={16} className="text-mora-accent mt-0.5 shrink-0" />
                <div className="flex-1">
                  <div className="font-medium text-mora-fg">
                    {status === "no-passphrase" ? "Set a passphrase to encrypt your keys" : "Locked — enter your passphrase"}
                  </div>
                  <div className="text-xs text-mora-fg-muted mt-1">
                    mora has no servers. Your API keys are encrypted with a passphrase only you know.
                  </div>
                </div>
                <Button variant="primary" onClick={() => { setDialogOpen(true); }}>
                  {status === "no-passphrase" ? "Set passphrase" : "Unlock"}
                </Button>
              </div>
            ) : null}

            <div className="mt-2 space-y-2">
              {PROVIDER_IDS.map((id) => (
                <ApiKeyRow
                  key={id}
                  provider={id}
                  unlocked={unlocked}
                  meta={keyMeta[id]}
                  onChanged={() => { void refreshKeys(); }}
                  onUnlockRequested={() => { setDialogOpen(true); }}
                />
              ))}
            </div>
          </Section>

          <Section
            title="Storage"
            description="mora stores all your projects and assets in this browser's IndexedDB. No server, no sync."
          >
            <div className="mora-card p-4 space-y-3 text-sm">
              {estimate ? (
                <div className="flex items-center justify-between">
                  <span className="text-mora-fg-muted">Used / Quota</span>
                  <span className="font-mono text-mora-fg">
                    {fmtBytes(estimate.usage)} / {fmtBytes(estimate.quota)}
                  </span>
                </div>
              ) : (
                <div className="text-mora-fg-faint text-xs">Storage estimate unavailable.</div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-mora-fg-muted">Persistent storage</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs">
                    {persisted === null ? "—" : persisted ? "enabled" : "disabled"}
                  </span>
                  {persisted === false ? (
                    <Button onClick={() => { void handlePersist(); }}>Enable</Button>
                  ) : null}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-mora-fg-muted">Orphaned assets</span>
                <div className="flex items-center gap-2">
                  {orphans === null ? (
                    <span className="font-mono text-xs text-mora-fg-faint">—</span>
                  ) : orphans.count === 0 ? (
                    <span className="font-mono text-xs text-mora-fg-faint">none</span>
                  ) : (
                    <>
                      <span className="font-mono text-xs text-mora-fg">
                        {orphans.count} · {fmtBytes(orphans.bytes)}
                      </span>
                      <Button
                        variant="secondary"
                        onClick={() => { void handleCleanup(); }}
                        disabled={cleaning}
                        leadingIcon={<Trash2 size={12} />}
                      >
                        {cleaning ? "Cleaning…" : "Clean up"}
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </Section>

          <Section
            title="Danger zone"
            description="Remove every API key and reset your passphrase."
          >
            <div className="mora-card p-4 flex items-start gap-3">
              <AlertTriangle size={16} className="text-mora-warn shrink-0 mt-0.5" />
              <div className="flex-1">
                <div className="text-sm font-medium text-mora-fg">Wipe API keys + passphrase</div>
                <div className="text-xs text-mora-fg-muted mt-1">
                  Your projects and assets are untouched. Only encrypted keys and the passphrase record are removed.
                </div>
              </div>
              <Button variant="danger" onClick={() => { void handleForget(); }}>Forget everything</Button>
            </div>
          </Section>

          <Section
            title="About"
            description="mora is a browser-based, node-based AI creative canvas. No backend, no auth, no signup. Your keys and your work stay on this device."
          >
            <div className="mora-card p-4 space-y-2 text-sm">
              <Row label="Version" value="0.5.0 (M5)" />
              <Row label="License" value="MIT" />
              <Row label="Status" value="Experimental · educational · built out of curiosity" />
              <Row label="Storage" value="IndexedDB" />
              <Row label="Encryption" value="AES-GCM-256, PBKDF2 600k, SHA-256" />
              <Row label="Sync" value="None — your work stays local" />
              <Row label="Source" value="github.com/Dragoon0x/mora" />
            </div>
            <div className="mt-3 text-[11px] text-mora-fg-muted leading-relaxed px-1">
              mora is a curiosity project, released as-is with no warranty. Use at your own risk —
              API keys, AI calls, and costs are your responsibility. Not affiliated with
              Flora.ai, Anthropic, OpenAI, Google, Fal.ai, or Replicate.
            </div>
          </Section>
        </main>

        <PassphraseDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          onSuccess={() => { void refreshKeys(); }}
        />
      </div>
    </TooltipProvider>
  );
}

function LockBadge({ status, onLock, onUnlock }: { status: string; onLock: () => void; onUnlock: () => void }): ReactNode {
  if (status === "unlocked") {
    return (
      <Button variant="secondary" onClick={onLock} leadingIcon={<LockOpen size={13} />}>Lock</Button>
    );
  }
  if (status === "locked" || status === "no-passphrase") {
    return (
      <Button variant="secondary" onClick={onUnlock} leadingIcon={<Lock size={13} />}>
        {status === "no-passphrase" ? "Set passphrase" : "Unlock"}
      </Button>
    );
  }
  return <span className={cn("text-[10px] text-mora-fg-faint")}>…</span>;
}

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }): ReactNode {
  return (
    <section>
      <h2 className="text-sm font-semibold text-mora-fg">{title}</h2>
      <p className="text-xs text-mora-fg-muted mt-1 mb-3 max-w-prose">{description}</p>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }): ReactNode {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-mora-fg-muted">{label}</span>
      <span className="font-mono text-mora-fg">{value}</span>
    </div>
  );
}

function fmtBytes(n: number): string {
  if (n === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log10(n) / Math.log10(1024)));
  return `${(n / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}
