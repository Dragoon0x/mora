import { create } from "zustand";
import { newAssetId } from "@/lib/id";

export type ToastKind = "info" | "success" | "error";

export interface Toast {
  id: string;
  kind: ToastKind;
  message: string;
  expiresAt: number;
}

interface ToasterState {
  toasts: Toast[];
  push: (kind: ToastKind, message: string, ttlMs?: number) => void;
  dismiss: (id: string) => void;
}

export const useToaster = create<ToasterState>((set) => ({
  toasts: [],
  push: (kind, message, ttlMs = 4000) => {
    const item: Toast = { id: newAssetId(), kind, message, expiresAt: Date.now() + ttlMs };
    set((s) => ({ toasts: [...s.toasts, item] }));
  },
  dismiss: (id) => { set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })); },
}));

export const toast = {
  info: (msg: string, ttlMs?: number): void => { useToaster.getState().push("info", msg, ttlMs); },
  success: (msg: string, ttlMs?: number): void => { useToaster.getState().push("success", msg, ttlMs); },
  error: (msg: string, ttlMs?: number): void => { useToaster.getState().push("error", msg, ttlMs ?? 6000); },
};
