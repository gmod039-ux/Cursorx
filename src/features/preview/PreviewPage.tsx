import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Eye,
  Loader2,
  AlertTriangle,
  ImageOff,
  Play,
  FileImage,
  Bookmark,
  Star,
} from "lucide-react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { getPackPreview } from "@/lib/bridge";
import type { BridgeError, PackPreview } from "@/lib/types";
import { useAppStore } from "@/store";
import { useNavigationStore } from "@/store/navigation";
import { useToastStore } from "@/store/toast";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBytes, cn } from "@/lib/utils";

function SlotCard({
  slot,
  file,
  name,
  size,
}: {
  slot: string;
  file?: string;
  name: string;
  size: number;
}) {
  const [failed, setFailed] = useState(false);
  const src = file ? convertFileSrc(file) : undefined;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.18 }}
    >
      <div className="flex flex-col gap-3 rounded-lg border border-border-subtle bg-surface/40 p-4 transition-colors duration-200 hover:border-border-strong">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[12px] font-medium text-fg-100">{slot}</span>
          <Badge variant="default" className="shrink-0">
            {formatBytes(size)}
          </Badge>
        </div>
        <div className="flex h-20 items-center justify-center overflow-hidden rounded-md border border-border-subtle bg-bg-800/60">
          {src && !failed ? (
            <img
              src={src}
              alt={slot}
              className="max-h-full max-w-full object-contain"
              draggable={false}
              onError={() => setFailed(true)}
            />
          ) : (
            <div className="flex flex-col items-center gap-1.5 text-fg-500">
              {file ? <ImageOff className="size-5" /> : <FileImage className="size-5" />}
              <span className="text-[11px]">{name || "No file"}</span>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export function PreviewPage() {
  const packs = useAppStore((s) => s.packs);
  const packsLoading = useAppStore((s) => s.packsLoading);
  const activePackId = useAppStore((s) => s.settings?.lastActivePackId);
  const applyPack = useAppStore((s) => s.applyPack);
  const togglePackFavorite = useAppStore((s) => s.togglePackFavorite);
  const supportsApply = useAppStore((s) => s.platform?.supportsSystemCursor ?? false);
  const previewPackId = useNavigationStore((s) => s.previewPackId);
  const setView = useNavigationStore((s) => s.setView);
  const toast = useToastStore((s) => s.toast);

  const [packId, setPackId] = useState<string>("");
  const [preview, setPreview] = useState<PackPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<BridgeError | null>(null);
  const [applying, setApplying] = useState(false);
  const [favoriteBusy, setFavoriteBusy] = useState(false);

  useEffect(() => {
    if (packs.length === 0) return;
    if (previewPackId && packs.some((p) => p.id === previewPackId)) {
      setPackId(previewPackId);
      return;
    }
    if (!packId) {
      const preferred =
        packs.find((p) => p.id === activePackId)?.id ??
        packs.find((p) => p.scheme.entries.length > 0)?.id ??
        packs[0].id;
      setPackId(preferred);
    }
  }, [packs, packId, activePackId, previewPackId]);

  useEffect(() => {
    if (!packId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    void getPackPreview(packId).then((res) => {
      if (cancelled) return;
      setLoading(false);
      if (res.ok) setPreview(res.data);
      else setError(res.error);
    });
    return () => {
      cancelled = true;
    };
  }, [packId]);

  const selectedPack = packs.find((p) => p.id === packId);
  const isFavorite = selectedPack?.favorite ?? false;
  const hoverFile = preview?.slots.find((s) => s.file)?.file;

  async function handleApply() {
    if (!packId) return;
    setApplying(true);
    const res = await applyPack(packId);
    setApplying(false);
    if (res.ok) toast("success", `${preview?.name ?? "Pack"} applied`, `${res.data.slotsChanged} cursor slots updated.`);
    else toast("error", "Apply failed", res.error.message);
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="flex h-full flex-col gap-6 overflow-y-auto p-8"
    >
      <PageHeader
        icon={Eye}
        title="Preview"
        description="Inspect every cursor in a pack, feel it live, and apply it with a single click."
      />

      {packsLoading ? (
        <div className="flex flex-col gap-4">
          <Card>
            <CardContent className="flex items-center gap-3 p-5">
              <Skeleton className="size-9 rounded-lg" />
              <Skeleton className="h-5 w-64" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center justify-center gap-3 p-8">
              <Loader2 className="size-4 animate-spin text-accent-400" /> Loading packs…
            </CardContent>
          </Card>
        </div>
      ) : packs.length === 0 ? (
        <EmptyState
          icon={Eye}
          title="Nothing to preview yet"
          description="Import a cursor pack first — then come back here to inspect and preview it."
          action={
            <Button onClick={() => setView("import")} variant="secondary" className="gap-2">
              Import a pack
            </Button>
          }
        />
      ) : (
        <>
          <Card>
            <CardContent className="flex flex-wrap items-center gap-4 p-5">
              <label className="flex items-center gap-3">
                <span className="text-[13px] font-medium text-fg-300">Pack</span>
                <Select
                  value={packId}
                  onChange={(e) => setPackId(e.target.value)}
                  className="min-w-56"
                >
                  {packs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </label>
              {selectedPack && (
                <button
                  onClick={async () => {
                    setFavoriteBusy(true);
                    const res = await togglePackFavorite(packId);
                    setFavoriteBusy(false);
                    if (res.ok)
                      toast(
                        res.data.favorite ? "success" : "info",
                        res.data.favorite ? "Added to favorites" : "Removed from favorites",
                      );
                  }}
                  disabled={favoriteBusy}
                  title={isFavorite ? "Remove from favorites" : "Add to favorites"}
                  className={cn(
                    "rounded-lg p-2 transition-colors",
                    isFavorite ? "text-amber-400" : "text-fg-500 hover:bg-surface-hover hover:text-fg-200",
                  )}
                >
                  <Star className={cn("size-4", isFavorite && "fill-current")} />
                </button>
              )}
              {preview && (
                <Badge variant="accent" className="gap-1.5">
                  <Bookmark className="size-3" /> {preview.slots.length} mapped slots
                </Badge>
              )}
              <div className="ml-auto flex items-center gap-3">
                <Button
                  className="gap-2"
                  onClick={() => void handleApply()}
                  disabled={applying || !supportsApply || (preview?.slots.length ?? 0) === 0}
                  title={supportsApply ? undefined : "This platform cannot apply packs"}
                >
                  {applying ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
                  Apply pack
                </Button>
              </div>
            </CardContent>
          </Card>

          <AnimatePresence mode="wait">
            {error && (
              <motion.div key="error" {...fade}>
                <Card className="border-danger/30">
                  <CardContent className="flex items-center gap-3 p-4">
                    <AlertTriangle className="size-5 shrink-0 text-danger" />
                    <span className="text-[13px] text-fg-100">
                      {error.message}
                      {error.detail ? ` — ${error.detail}` : ""}
                    </span>
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {loading && (
              <motion.div key="loading" {...fade}>
                <Card>
                  <CardContent className="flex items-center gap-3 p-6 text-[13px] text-fg-400">
                    <Loader2 className="size-4 animate-spin text-accent-400" /> Loading preview…
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {!loading && preview && (
              <motion.div key="content" {...fade} className="flex flex-col gap-6">
                <Card>
                  <CardContent className="flex flex-col gap-3 p-6">
                    <div className="flex flex-col gap-1">
                      <h2 className="text-[15px] font-semibold tracking-tight text-fg-100">
                        Live feel
                      </h2>
                      <p className="text-[12px] text-fg-500">
                        Hover over the field with your real cursor to feel{" "}
                        {preview.name}. Rendered live from the pack's{" "}
                        {hoverFile ? "first cursor file" : "mapped cursors"}.
                      </p>
                    </div>
                    <div
                      className="flex h-40 items-center justify-center rounded-xl border border-dashed border-border-strong/60 bg-surface/30 text-[13px] font-medium text-fg-400 transition-colors"
                      style={
                        hoverFile
                          ? { cursor: `url("${convertFileSrc(hoverFile)}") 1 1, auto` }
                          : undefined
                      }
                    >
                      Hover here
                    </div>
                  </CardContent>
                </Card>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                  {preview.slots.map((slot) => (
                    <SlotCard
                      key={slot.slot}
                      slot={slot.slot}
                      file={slot.file}
                      name={slot.name}
                      size={slot.size}
                    />
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </motion.div>
  );
}

const fade = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0 },
  transition: { duration: 0.25, ease: [0.16, 1, 0.3, 1] as const },
};
