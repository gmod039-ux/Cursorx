import { useState } from "react";
import { motion } from "framer-motion";
import {
  MousePointer2,
  Trash2,
  FolderOpen,
  FileArchive,
  Eye,
  Play,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { deletePack } from "@/lib/bridge";
import type { BridgeError, CursorPack } from "@/lib/types";
import { useAppStore } from "@/store";
import { useNavigationStore } from "@/store/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function formatDate(ms: number): string {
  try {
    return new Date(ms).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "";
  }
}

interface PackCardProps {
  pack: CursorPack;
}

function PackCard({ pack }: PackCardProps) {
  const refreshPacks = useAppStore((s) => s.refreshPacks);
  const applyPack = useAppStore((s) => s.applyPack);
  const setView = useNavigationStore((s) => s.setView);
  const supportsApply = useAppStore((s) => s.platform?.supportsSystemCursor ?? false);
  const activePackId = useAppStore((s) => s.settings?.lastActivePackId);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState<BridgeError | null>(null);

  const isActive = activePackId === pack.id;

  async function handleDelete() {
    if (!confirming) {
      setConfirming(true);
      window.setTimeout(() => setConfirming(false), 3500);
      return;
    }
    setBusy(true);
    const res = await deletePack(pack.id);
    if (res.ok) await refreshPacks();
    setBusy(false);
    setConfirming(false);
  }

  async function handleApply() {
    setApplying(true);
    setApplyError(null);
    const res = await applyPack(pack.id);
    if (!res.ok) setApplyError(res.error);
    setApplying(false);
  }

  return (
    <Card
      className={`flex flex-col gap-4 transition-colors duration-200 hover:border-border-strong ${
        isActive ? "border-accent-500/40" : ""
      }`}
    >
      <CardContent className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-accent-500/15">
              <MousePointer2 className="size-5 text-accent-300" />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-fg-100">
                {pack.name}
                {isActive && <Badge variant="success">Active</Badge>}
              </span>
              <span className="flex items-center gap-2 text-[12px] text-fg-400">
                v{pack.version} · installed {formatDate(pack.installedAt)}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="accent">
              {pack.scheme.entries.length} slot{pack.scheme.entries.length === 1 ? "" : "s"}
            </Badge>
            <Badge variant={pack.source.kind === "archive" ? "info" : "default"}>
              {pack.source.kind === "archive" ? (
                <FileArchive className="size-3" />
              ) : (
                <FolderOpen className="size-3" />
              )}
              {pack.source.kind}
            </Badge>
          </div>
        </div>

        {applyError && (
          <div className="flex items-start gap-2 rounded-lg border border-danger/25 bg-danger/10 p-3">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" />
            <span className="text-[12px] leading-relaxed text-danger">
              {applyError.message}
              {applyError.detail ? ` — ${applyError.detail}` : ""}
            </span>
          </div>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 text-fg-400"
            onClick={() => setView("preview")}
          >
            <Eye className="size-4" /> Preview
          </Button>
          <div className="flex items-center gap-2">
            <Button
              variant={confirming ? "destructive" : "ghost"}
              size="sm"
              className="gap-1.5"
              onClick={() => void handleDelete()}
              disabled={busy}
            >
              <Trash2 className="size-4" />
              {confirming ? "Confirm delete" : "Delete"}
            </Button>
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => void handleApply()}
              disabled={applying || !supportsApply}
              title={
                supportsApply
                  ? undefined
                  : "This platform cannot replace the system cursor"
              }
            >
              {applying ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
              {isActive ? "Re-apply" : "Apply"}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function PacksPage() {
  const packs = useAppStore((s) => s.packs);
  const packsLoading = useAppStore((s) => s.packsLoading);
  const setView = useNavigationStore((s) => s.setView);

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
              <MousePointer2 className="size-5 text-accent-300" />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-fg-100">Installed Packs</h1>
            <Badge variant="accent">{packs.length}</Badge>
          </div>
          <p className="max-w-prose text-[13px] leading-relaxed text-fg-400">
            Cursor themes installed on this device. Preview and apply any pack with a
            single click.
          </p>
        </div>
        <Button onClick={() => setView("import")} className="gap-2">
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
          <MousePointer2 className="size-10 text-fg-500" />
          <span className="text-[13px] font-medium text-fg-400">No packs installed yet</span>
          <p className="max-w-sm text-center text-[12px] leading-relaxed text-fg-500">
            Import a cursor pack from a folder or a ZIP archive to get started.
          </p>
          <Button onClick={() => setView("import")} variant="secondary" className="mt-1">
            Import a pack
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {packs.map((pack) => (
            <PackCard key={pack.id} pack={pack} />
          ))}
        </div>
      )}
    </motion.div>
  );
}
