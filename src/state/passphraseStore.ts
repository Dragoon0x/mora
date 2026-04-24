import { create } from "zustand";
import {
  hasPassphrase, isUnlocked, lock as kmLock, rememberSession,
  setPassphrase as kmSetPassphrase, tryUnlockFromSession,
  unlockWithPassphrase,
} from "@/crypto/keyManager";

export type PassphraseStatus = "loading" | "no-passphrase" | "locked" | "unlocked";

interface PassphraseState {
  status: PassphraseStatus;
  /** Determine current status by probing IndexedDB and the session cache. */
  init: () => Promise<void>;
  setPassphrase: (passphrase: string, remember: boolean) => Promise<void>;
  unlock: (passphrase: string, remember: boolean) => Promise<boolean>;
  lock: () => void;
}

export const usePassphraseStore = create<PassphraseState>((set) => ({
  status: "loading",

  init: async () => {
    if (isUnlocked()) {
      set({ status: "unlocked" });
      return;
    }
    if (await tryUnlockFromSession()) {
      set({ status: "unlocked" });
      return;
    }
    if (await hasPassphrase()) {
      set({ status: "locked" });
      return;
    }
    set({ status: "no-passphrase" });
  },

  setPassphrase: async (passphrase, remember) => {
    await kmSetPassphrase(passphrase);
    if (remember) await rememberSession();
    set({ status: "unlocked" });
  },

  unlock: async (passphrase, remember) => {
    const ok = await unlockWithPassphrase(passphrase);
    if (!ok) return false;
    if (remember) await rememberSession();
    set({ status: "unlocked" });
    return true;
  },

  lock: () => {
    kmLock();
    set({ status: "locked" });
  },
}));
