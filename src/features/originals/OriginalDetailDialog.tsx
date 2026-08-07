import { useState } from "react";
import { Play, Download, Loader2, Eye, Heart, Info } from "lucide-react";
import { useAppStore } from "@/store";
import { useOriginalsStore } from "@/store/originals";
import { useNavigationStore } from "@/store/navigation";
import { useToastStore } from "@/store/toast";
import { getCategory, type OriginalPackDef } from "@/features/originals/catalog";
import { OriginalArt } from "@/features/originals/art";
import { generateCurFiles, toOriginalMeta } from "@/features/originals/actions";
import { RarityBadge } from "@/components/RarityBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { CursorPack } from "@/lib/types";

const SLOT_LABELS: Record<string, string> = {
  arrow: "Primary",
  wait: "Busy",
  hand: "Hand",
};

export function OriginalDetailDialog({
  pack,
  installed,
  open,
  onOpenChange,
}: {
  pack: OriginalPackDef;
  installed?: CursorPack;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const platform = useAppStore((s) => s.platform);
  const installOriginal = useAppStore((s) => s.installOriginal);
  const applyPack = useAppStore((s) => s.applyPack);
  const openPreview = useNavigationStore((s) => s.openPreview);
  const toast = useToastStore((s) => s.toast);
  const toastUpdate = useToastStore((s) => s.update);
  const toastDismiss = useToastStore((s) => s.dismiss);
  const favorite = useOriginalsStore((s) => s.favorites.includes(pack.id));
  const toggleFavorite = useOriginalsStore((s) => s.toggleFavorite);

  const [busy, setBusy] = useState<null | "install" | "apply">(null);

  const category = getCategory(pack.category);
  const supportsApply = platform?.supportsSystemCursor ?? false;
  const guidance = platform?.applyGuidance;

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
      if (res.ok) toastUpdate(t, "success", `${pack.name} applied`, `${res.data.slotsChanged} cursor slots updated.`);
      else toastUpdate(t, "error", `Could not apply ${pack.name}`, res.error.message);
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="flex size-16 items-center justify-center overflow-hidden rounded-xl"
                style={{
                  background: `radial-gradient(120% 120% at 50% 0%, ${pack.palette.from} 0%, ${pack.palette.to} 100%)`,
                }}
              >
                <OriginalArt art={pack.art} size={72} />
              </div>
              <div className="flex flex-col gap-1">
                <DialogTitle className="text-lg">{pack.name}</DialogTitle>
                <div className="flex items-center gap-2">
                  <RarityBadge rarity={pack.rarity} />
                  <Badge variant="default">
                    <category.icon className="size-3" /> {category.name}
                  </Badge>
                </div>
              </div>
            </div>
            <button
              onClick={() => toggleFavorite(pack.id)}
              aria-label={favorite ? "Remove from wishlist" : "Add to wishlist"}
              className={cn(
                "rounded-lg p-1.5 transition-colors",
                favorite ? "text-amber-400" : "text-fg-500 hover:bg-surface-hover hover:text-fg-200",
              )}
            >
              <Heart className={cn("size-4", favorite && "fill-current")} />
            </button>
          </div>
          <DialogDescription className="pt-1">{pack.description}</DialogDescription>
        </DialogHeader>

        {/* Slot variants */}
        <div className="grid grid-cols-3 gap-3">
          {pack.slots.map((slot) => (
            <div
              key={slot}
              className="flex flex-col items-center gap-2 rounded-xl border border-border-subtle bg-surface/40 p-3"
            >
              <OriginalArt art={pack.art} variant={slot} size={56} />
              <span className="text-[11px] font-medium uppercase tracking-wide text-fg-500">
                {SLOT_LABELS[slot] ?? slot}
              </span>
            </div>
          ))}
        </div>

        {/* Features */}
        <div className="flex flex-wrap gap-1.5">
          {pack.features.map((f) => (
            <Badge key={f} variant="accent" className="px-2 py-0.5 text-[11px]">
              {f}
            </Badge>
          ))}
        </div>

        {/* Platform note */}
        {!supportsApply && (
          <div className="flex items-start gap-2.5 rounded-lg border border-warning/25 bg-warning/10 p-3">
            <Info className="mt-0.5 size-4 shrink-0 text-warning" />
            <div className="flex flex-col gap-0.5">
              <span className="text-[12px] font-medium text-warning/90">
                {guidance?.title ?? "Apply is not supported on this platform"}
              </span>
              <span className="text-[12px] leading-relaxed text-fg-400">
                {guidance?.message}
              </span>
            </div>
          </div>
        )}

        <DialogFooter className="justify-end gap-2">
          {installed && (
            <Button
              variant="outline"
              className="gap-1.5"
              onClick={() => {
                onOpenChange(false);
                openPreview(installed.id);
              }}
            >
              <Eye className="size-4" /> View in Preview
            </Button>
          )}
          {!supportsApply && (
            <Button
              variant="secondary"
              className="gap-1.5"
              onClick={() => void handleInstall()}
              disabled={busy !== null}
            >
              {busy === "install" ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
              {installed ? "Installed" : "Install"}
            </Button>
          )}
          {supportsApply && (
            <Button
              className="gap-1.5"
              onClick={() => void handleApply()}
              disabled={busy !== null}
            >
              {busy === "apply" ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
              {installed ? "Apply" : "Install & Apply"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
