import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, AlertTriangle, Info, X, Loader2 } from "lucide-react";
import { useToastStore, type ToastKind } from "@/store/toast";

const ICONS: Record<ToastKind, typeof Info | null> = {
  success: CheckCircle2,
  error: AlertTriangle,
  info: Info,
  busy: null,
};

const TONES: Record<ToastKind, string> = {
  success: "text-success",
  error: "text-danger",
  info: "text-info",
  busy: "text-accent-300",
};

/** Floating notification stack rendered above all content. */
export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[100] flex flex-col items-center gap-2 px-6">
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => {
          const Icon = ICONS[toast.kind];
          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl glass-strong p-3.5 shadow-xl shadow-black/30"
            >
              {toast.kind === "busy" ? (
                <Loader2
                  className={`mt-0.5 size-4.5 shrink-0 animate-spin ${TONES[toast.kind]}`}
                />
              ) : (
                Icon && <Icon className={`mt-0.5 size-4.5 shrink-0 ${TONES[toast.kind]}`} />
              )}
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-[13px] font-medium text-fg-100">{toast.title}</span>
                {toast.description && (
                  <span className="text-[12px] leading-relaxed text-fg-400">
                    {toast.description}
                  </span>
                )}
              </div>
              <button
                onClick={() => dismiss(toast.id)}
                className="rounded-md p-1 text-fg-500 transition-colors hover:bg-surface-hover hover:text-fg-200"
                aria-label="Dismiss"
              >
                <X className="size-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
