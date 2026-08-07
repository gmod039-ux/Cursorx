import { create } from "zustand";

export type ToastKind = "success" | "error" | "info" | "busy";

export interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  description?: string;
  loading?: boolean;
}

export interface ToastOptions {
  /** How long (ms) before auto-dismiss. Omitted for "busy" toasts. */
  duration?: number;
  /** Indeterminate progress shown for "busy" toasts. */
  loading?: boolean;
}

interface ToastState {
  toasts: Toast[];
  toast: (kind: ToastKind, title: string, description?: string, opts?: ToastOptions) => number;
  update: (id: number, kind: ToastKind, title?: string, description?: string) => void;
  dismiss: (id: number) => void;
}

const MAX_TOASTS = 4;
const DEFAULT_DURATION = 4200;

let nextId = 1;

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  toast: (kind, title, description, opts) => {
    const id = nextId++;
    set((s) => ({
      toasts: [
        ...s.toasts.slice(-(MAX_TOASTS - 1)),
        { id, kind, title, description, loading: opts?.loading },
      ],
    }));
    const duration =
      opts?.duration ?? (kind === "busy" ? 0 : kind === "error" ? 6000 : DEFAULT_DURATION);
    if (duration > 0) {
      window.setTimeout(() => {
        if (get().toasts.some((t) => t.id === id)) get().dismiss(id);
      }, duration);
    }
    return id;
  },
  update: (id, kind, title, description) =>
    set((s) => ({
      toasts: s.toasts.map((t) =>
        t.id === id ? { ...t, kind, title: title ?? t.title, description: description ?? t.description } : t,
      ),
    })),
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
