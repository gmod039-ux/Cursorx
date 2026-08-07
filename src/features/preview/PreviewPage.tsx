import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Eye, Loader2, AlertTriangle, ImageOff, Play, FileImage } from "lucide-react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { getPackPreview } from "@/lib/bridge";
import type { BridgeError, PackPreview } from "@/lib/types";
import { useAppStore } from "@/store";
import { useNavigationStore } from "@/store/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function SlotCard({ slot, file, name, size }: { slot: string; file?: string; name: string; size: number }) {
  const [failed, setFailed] = useState(false);
  const src = file ? convertFileSrc(file) : undefined;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border-subtle bg-surface/40 p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-fg-100">{slot}</span>
        <Badge variant="default">{formatBytes(size)}</Badge>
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
  );
}

export function PreviewPage() {
  const packs = useAppStore((s) => s.packs);
  const packsLoading = useAppStore((s) => s.packsLoading);
  const activePackId = useAppStore((s) => s.settings?.lastActivePackId);
  const applyPack = useAppStore((s) => s.applyPack);
  const supportsApply = useAppStore((s) => s.platform?.supportsSystemCursor ?? false);
  const setView = useNavigationStore((s) => s.setView);

  const [packId, setPackId] = useState<string>("");
  const [preview, setPreview] = useState<PackPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<BridgeError | null>(null);
  const [applying, setApplying] = useState(false);
  const [applyMessage, setApplyMessage] = useState<string | null>(null);

  useEffect(() => {
    if (packs.length > 0 && !packId) {
      const preferred =
        packs.find((p) => p.id === activePackId)?.id ??
        packs.find((p) => p.scheme.entries.length > 0)?.id ??
        packs[0].id;
      setPackId(preferred);
    }
  }, [packs, packId, activePackId]);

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

  const hoverFile = preview?.slots.find((s) => s.file)?.file;

  async function handleApply() {
    if (!packId) return;
    setApplying(true);
    setApplyMessage(null);
    const res = await applyPack(packId);
    if (res.ok) setApplyMessage(`Applied with ${res.data.slotsChanged} cursor slots.`);
    else setApplyMessage(res.error.message);
    setApplying(false);
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="flex h-full flex-col gap-6 overflow-y-auto p-8"
    >
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl glass-card">
              <Eye className="size-5 text-accent-300" />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-fg-100">Preview</h1>
          </div>
          <p className="max-w-prose text-[13px] leading-relaxed text-fg-400">
            Inspect every cursor in a pack and feel it live before applying.
          </p>
        </div>
        <Button
          variant="secondary"
          className="gap-2"
          onClick={() => setView("import")}
        >
          Import a pack
        </Button>
      </div>

      {packsLoading ? (
        <Card>
          <CardContent className="flex items-center gap-3 p-6 text-[13px] text-fg-400">
            <Loader2 className="size-4 animate-spin text-accent-400" /> Loading packs…
          </CardContent>
        </Card>
      ) : packs.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border-strong/50 bg-surface/30">
          <Eye className="size-10 text-fg-500" />
          <span className="text-[13px] font-medium text-fg-400">Nothing to preview yet</span>
          <p className="max-w-sm text-center text-[12px] leading-relaxed text-fg-500">
            Import a cursor pack first — then come back here to preview it.
          </p>
        </div>
      ) : (
        <>
          <Card>
            <CardContent className="flex flex-wrap items-center gap-4 p-5">
              <label className="flex items-center gap-3">
                <span className="text-[13px] font-medium text-fg-300">Pack</span>
                <select
                  value={packId}
                  onChange={(e) => setPackId(e.target.value)}
                  className="h-9 min-w-56 rounded-lg border border-border-strong bg-bg-800 px-3 text-[13px] text-fg-100 focus:border-accent-500 focus:outline-none"
                >
                  {packs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              {preview && (
                <>
                  <Badge variant="accent">{preview.slots.length} mapped slots</Badge>
                  <div className="ml-auto flex items-center gap-3">
                    {applyMessage && (
                      <span
                        className={`text-[12px] ${applyMessage.startsWith("Applied") ? "text-success" : "text-danger"}`}
                      >
                        {applyMessage}
                      </span>
                    )}
                    <Button
                      className="gap-2"
                      onClick={() => void handleApply()}
                      disabled={applying || !supportsApply || preview.slots.length === 0}
                      title={supportsApply ? undefined : "This platform cannot apply packs"}
                    >
                      {applying ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Play className="size-4" />
                      )}
                      Apply pack
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {error && (
            <Card className="border-danger/30">
              <CardContent className="flex items-center gap-3 p-4">
                <AlertTriangle className="size-5 shrink-0 text-danger" />
                <span className="text-[13px] text-fg-100">
                  {error.message}
                  {error.detail ? ` — ${error.detail}` : ""}
                </span>
              </CardContent>
            </Card>
          )}

          {loading && (
            <Card>
              <CardContent className="flex items-center gap-3 p-6 text-[13px] text-fg-400">
                <Loader2 className="size-4 animate-spin text-accent-400" /> Loading preview…
              </CardContent>
            </Card>
          )}

          {!loading && preview && (
            <>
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
                    style={hoverFile ? { cursor: `url("${convertFileSrc(hoverFile)}") 1 1, auto` } : undefined}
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
            </>
          )}
        </>
      )}
    </motion.div>
  );
}
