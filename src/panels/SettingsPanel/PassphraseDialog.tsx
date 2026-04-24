import { useEffect, useState, type ReactNode } from "react";
import { Lock, ShieldCheck, Unlock } from "lucide-react";
import { Dialog, DialogContent } from "@/ui/primitives/Dialog";
import { Button } from "@/ui/primitives/Button";
import { Input } from "@/ui/primitives/Input";
import { usePassphraseStore } from "@/state/passphraseStore";
import { toast } from "@/ui/toast";

interface PassphraseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called after a successful unlock or setup. */
  onSuccess?: () => void;
}

export function PassphraseDialog({ open, onOpenChange, onSuccess }: PassphraseDialogProps): ReactNode {
  const status = usePassphraseStore((s) => s.status);
  const setPassphrase = usePassphraseStore((s) => s.setPassphrase);
  const unlock = usePassphraseStore((s) => s.unlock);

  const [mode, setMode] = useState<"setup" | "unlock">("unlock");
  const [pass, setPass] = useState("");
  const [confirm, setConfirm] = useState("");
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMode(status === "no-passphrase" ? "setup" : "unlock");
  }, [status, open]);

  useEffect(() => {
    if (!open) {
      setPass(""); setConfirm(""); setError(null); setBusy(false);
    }
  }, [open]);

  const handleSubmit = async (): Promise<void> => {
    setError(null);
    if (pass.length === 0) { setError("Enter a passphrase."); return; }

    if (mode === "setup") {
      if (pass.length < 8) { setError("At least 8 characters, please."); return; }
      if (pass !== confirm) { setError("Passphrases don't match."); return; }
      setBusy(true);
      try {
        await setPassphrase(pass, remember);
        toast.success("Passphrase set — your keys will be encrypted.");
        onSuccess?.();
        onOpenChange(false);
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setBusy(false);
      }
      return;
    }

    setBusy(true);
    try {
      const ok = await unlock(pass, remember);
      if (!ok) { setError("That passphrase didn't match."); return; }
      toast.success("Unlocked");
      onSuccess?.();
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  };

  const isSetup = mode === "setup";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent width="sm" hideCloseButton>
        <div className="flex items-start gap-3 mb-3">
          <div className="h-9 w-9 rounded-full bg-mora-accent-soft flex items-center justify-center shrink-0">
            {isSetup ? (
              <ShieldCheck size={18} className="text-mora-accent" />
            ) : (
              <Lock size={18} className="text-mora-accent" />
            )}
          </div>
          <div>
            <div className="text-sm font-semibold text-mora-fg">
              {isSetup ? "Set a passphrase" : "Unlock your keys"}
            </div>
            <div className="text-xs text-mora-fg-muted mt-1 leading-snug">
              {isSetup
                ? "mora encrypts your API keys with this passphrase. There's no server — if you forget it, you'll need to re-enter your keys."
                : "Enter the passphrase you set when you first added a key."}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <Input
            type="password"
            placeholder="Passphrase"
            autoFocus
            value={pass}
            onChange={(e) => { setPass(e.target.value); setError(null); }}
            onKeyDown={(e) => { if (e.key === "Enter" && !isSetup) void handleSubmit(); }}
            aria-label="Passphrase"
            autoComplete={isSetup ? "new-password" : "current-password"}
          />
          {isSetup ? (
            <Input
              type="password"
              placeholder="Confirm passphrase"
              value={confirm}
              onChange={(e) => { setConfirm(e.target.value); setError(null); }}
              onKeyDown={(e) => { if (e.key === "Enter") void handleSubmit(); }}
              aria-label="Confirm passphrase"
              autoComplete="new-password"
            />
          ) : null}

          <label className="flex items-center gap-2 text-xs text-mora-fg-muted mt-2 select-none">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => { setRemember(e.target.checked); }}
              className="accent-[var(--color-mora-accent)]"
            />
            Remember for this browser session (cleared on tab close)
          </label>
        </div>

        {error ? (
          <div role="alert" className="mt-3 text-xs text-mora-error">{error}</div>
        ) : null}

        <div className="flex justify-end gap-2 mt-5">
          <Button onClick={() => { onOpenChange(false); }} disabled={busy}>Cancel</Button>
          <Button variant="primary" onClick={() => { void handleSubmit(); }} disabled={busy} leadingIcon={<Unlock size={14} />}>
            {busy ? (isSetup ? "Saving…" : "Unlocking…") : (isSetup ? "Save passphrase" : "Unlock")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
