import { useState } from "react";
import { motion } from "framer-motion";
import { Eye, Play, Loader2, Heart, Download, Sparkles } from "lucide-react";
import { useAppStore } from "@/store";
import { useOriginalsStore } from "@/store/originals";
import { useToastStore } from "@/store/toast";
import { getCategory, type OriginalPackDef } from "@/features/originals/catalog";
import { OriginalArt } from "@/features/originals/art";
import { generateCurFiles, toOriginalMeta } from "@/features/originals/actions";
import { RarityBadge } from "@/components/RarityBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CursorPack } from "@/lib/types";

export function OriginalCard({
  pack,
  installed,
  onOpenDetail,
  compact = false,
}: {
  pack: OriginalPackDef;
  installed?: CursorPack;
  onOpenDetail: (pack: OriginalPackDef) => void;
  compact?: boolean;
}) {
  const supportsApply = useAppStore((s) => s.platform?.supportsSystemCursor ?? false);
  const installOriginal = useAppStore((s) => s.installOriginal);
  const applyPack = useAppStore((s) => s.applyPack);
  const toast = useToastStore((s) => s.toast);
  const toastUpdate = useToastStore((s) => s.update);
  const toastDismiss = useToastStore((s) => s.dismiss);
  const favorite = useOriginalsStore((s) => s.favorites.includes(pack.id));
  const toggleFavorite = useOriginalsStore((s) => s.toggleFavorite);

  const [busy, setBusy] = useState<null | "install" | "apply">(null);

  const category = getCategory(pack.category);

  /** Installs the pack, returning its id (idempotent). */
  async function ensureInstalled(): Promise<string | null> {
    if (installed) return installed.id;
    const files = await generateCurFiles(pack);
    const res = await installOriginal(toOriginalMeta(pack), files);
    if (!res.ok) {
      toast("error", `Could not install ${pack.name}`, res.error.message);
      return null;
    }
    return res.data.pack.id;
  }

  async function handleApply() {
    setBusy("apply");
    const t = toast("busy", `Installing ${pack.name}…`);
    const id = await ensureInstalled();
    if (id) {
      toastUpdate(t, "busy", `Applying ${pack.name}…`);
      const res = await applyPack(id);
      if (res.ok) {
        toastUpdate(t, "success", `${pack.name} applied`, `${res.data.slotsChanged} cursor slots updated.`);
      } else {
        toastUpdate(t, "error", `Could not apply ${pack.name}`, res.error.message);
      }
    } else {
      toastDismiss(t);
    }
    setBusy(null);
  }

  async function handleInstall() {
    setBusy("install");
    const t = toast("busy", `Installing ${pack.name}…`);
    const id = await ensureInstalled();
    setBusy(null);
    if (id) toastUpdate(t, "success", `${pack.name} installed`, "Added to your Installed Packs.");
    else toastDismiss(t);
  }

  const primaryBusy = busy === "apply";
  const installBusy = busy === "install";
  const canApply = supportsApply;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className={cn(compact && "min-w-0")}
    >
      <div className="group flex h-full flex-col overflow-hidden rounded-xl border border-border-subtle bg-surface/30 transition-all duration-200 hover:border-border-strong hover:shadow-lg hover:shadow-black/20">
        {/* Art stage */}
        <button
          onClick={() => onOpenDetail(pack)}
          className="relative flex h-40 w-full items-center justify-center overflow-hidden p-4 text-left"
          style={{
            background: `radial-gradient(120% 120% at 50% 0%, ${pack.palette.from} 0%, ${pack.palette.to} 100%)`,
          }}
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-60"
            style={{
              background: `radial-gradient(60% 60% at 50% 100%, color-mix(in srgb, ${pack.palette.glow} 45%, transparent) 0%, transparent 70%)`,
            }}
          />
          <OriginalArt
            art={pack.art}
            size={compact ? 84 : 104}
            className="relative z-10 drop-shadow-[0_10px_18px_rgba(0,0,0,0.45)] transition-transform duration-300 group-hover:scale-105"
          />

          <div className="absolute left-3 top-3 flex items-center gap-1.5">
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleFavorite(pack.id);
              }}
              aria-label={favorite ? "Remove from wishlist" : "Add to wishlist"}
              className={cn(
                "rounded-lg p-1.5 backdrop-blur-sm transition-colors",
                favorite
                  ? "text-amber-400"
                  : "bg-black/25 text-white/70 hover:bg-black/40 hover:text-white",
              )}
            >
              <Heart className={cn("size-4", favorite && "fill-current")} />
            </button>
            {installed && (
              <span className="flex items-center gap-1 rounded-full bg-black/35 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-white/90 backdrop-blur-sm">
                <Download className="size-3" /> Installed
              </span>
            )}
          </div>

          <RarityBadge rarity={pack.rarity} className="absolute right-3 top-3" />

          <div className="absolute bottom-3 left-3 flex items-center gap-1.5">
            <span className="flex items-center gap-1.5 rounded-full bg-black/35 px-2 py-0.5 text-[11px] font-medium text-white/90 backdrop-blur-sm">
              <category.icon className="size-3" /> {category.name}
            </span>
            {pack.popular && (
              <span className="flex items-center gap-1 rounded-full bg-accent-500/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white backdrop-blur-sm">
                <Sparkles className="size-3" /> Popular
              </span>
            )}
          </div>
        </button>

        {/* Info */}
        <div className="flex flex-1 flex-col gap-2.5 p-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-[15px] font-semibold tracking-tight text-fg-100">
              {pack.name}
            </span>
            <span className="text-[12px] text-fg-400">{pack.tagline}</span>
          </div>

          <div className="flex flex-wrap gap-1">
            {pack.features.map((f) => (
              <Badge key={f} variant="default" className="px-2 py-0 text-[10px]">
                {f}
              </Badge>
            ))}
          </div>

          <div className="mt-auto flex items-center gap-2 border-t border-border-subtle pt-3">
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-fg-400"
              onClick={() => onOpenDetail(pack)}
            >
              <Eye className="size-4" /> Preview
            </Button>
            {canApply ? (
              <Button
                size="sm"
                className="ml-auto gap-1.5"
                onClick={() => void handleApply()}
                disabled={primaryBusy || installBusy}
                title={installed ? `Apply ${pack.name}` : `Install and apply ${pack.name}`}
              >
                {primaryBusy ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
                Apply
              </Button>
            ) : (
              <Button
                variant="secondary"
                size="sm"
                className="ml-auto gap-1.5"
                onClick={() => void handleInstall()}
                disabled={installBusy || primaryBusy}
                title={
                  installed
                    ? "Already in your Installed Packs"
                    : "Install this platform cannot apply it — installing keeps it ready for Windows"
                }
              >
                {installBusy ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
                {installed ? "Installed" : "Install"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
