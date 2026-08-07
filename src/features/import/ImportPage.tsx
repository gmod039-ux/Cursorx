import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  FolderDown,
  FolderOpen,
  FileArchive,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Copy,
  Files,
  Info,
  MousePointerClick,
} from "lucide-react";
import { open } from "@tauri-apps/plugin-dialog";
import { installPackFromFolder, installPackFromZip } from "@/lib/bridge";
import type { BridgeError, CursorPack, ImportOutcome } from "@/lib/types";
import { useAppStore } from "@/store";
import { useNavigationStore } from "@/store/navigation";
import { useToastStore } from "@/store/toast";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ImportStatus =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "success"; outcome: ImportOutcome }
  | { kind: "error"; error: BridgeError };

interface SourceCardProps {
  title: string;
  description: string;
  icon: typeof FolderOpen;
  hint: string;
  onPick: () => void;
  disabled?: boolean;
}

function SourceCard({ title, description, icon: Icon, hint, onPick, disabled }: SourceCardProps) {
  return (
    <motion.div whileHover={{ y: -3 }} transition={{ type: "spring", stiffness: 400, damping: 28 }}>
      <Card className="h-full transition-colors duration-200 hover:border-accent-500/40">
        <CardContent className="flex h-full flex-col gap-5 p-6">
          <div className="flex items-start gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-500/15 ring-1 ring-inset ring-accent-500/20">
              <Icon className="size-5 text-accent-300" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[15px] font-semibold tracking-tight text-fg-100">{title}</span>
              <span className="text-[12px] leading-relaxed text-fg-400">{description}</span>
            </div>
          </div>
          <div className="mt-auto flex items-center justify-between gap-3">
            <span className="text-[11px] text-fg-500">{hint}</span>
            <Button onClick={onPick} variant="secondary" className="gap-1.5" disabled={disabled}>
              Choose source <ArrowRight className="size-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export function ImportPage() {
  const refreshPacks = useAppStore((s) => s.refreshPacks);
  const setView = useNavigationStore((s) => s.setView);
  const toast = useToastStore((s) => s.toast);
  const [status, setStatus] = useState<ImportStatus>({ kind: "idle" });

  async function runImport(kind: "folder" | "zip") {
    setStatus({ kind: "loading" });
    const result =
      kind === "folder"
        ? await open({ directory: true, title: "Select a cursor pack folder" })
        : await open({
            multiple: false,
            title: "Select a cursor pack archive",
            filters: [{ name: "Cursor pack archive", extensions: ["zip"] }],
          });

    if (result === null) {
      setStatus({ kind: "idle" });
      return;
    }
    const path = Array.isArray(result) ? result[0] : result;
    if (!path) {
      setStatus({ kind: "idle" });
      return;
    }

    const res =
      kind === "folder" ? await installPackFromFolder(path) : await installPackFromZip(path);
    if (res.ok) {
      await refreshPacks();
      setStatus({ kind: "success", outcome: res.data });
      toast("success", `${res.data.pack.name} installed`);
      if (res.data.duplicateOf) {
        toast("info", "Possible duplicate", "An installed pack looks similar to this import.");
      }
    } else {
      setStatus({ kind: "error", error: res.error });
    }
  }

  const duplicatePack: CursorPack | undefined =
    status.kind === "success"
      ? useAppStore.getState().packs.find((p) => p.id === status.outcome.duplicateOf)
      : undefined;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="flex h-full flex-col gap-6 overflow-y-auto p-8"
    >
      <PageHeader
        icon={FolderDown}
        title="Import"
        description="Import cursor packs from a folder or a ZIP archive. CursorX validates every file, maps it to system slots, detects duplicates, and organizes it automatically."
        badge={<Badge variant="accent">.cur · .ani · .ico</Badge>}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SourceCard
          title="From a folder"
          description="Pick an unpacked folder containing cursor files. Manifests (.theme, install.inf) are parsed when present."
          hint="Recursive scan · manifests supported"
          icon={FolderOpen}
          onPick={() => void runImport("folder")}
          disabled={status.kind === "loading"}
        />
        <SourceCard
          title="From a ZIP archive"
          description="Pick a .zip cursor theme. CursorX extracts it safely and organizes the files for you."
          hint="ZIP + safe extraction"
          icon={FileArchive}
          onPick={() => void runImport("zip")}
          disabled={status.kind === "loading"}
        />
      </div>

      <AnimatePresence mode="wait">
        {status.kind === "loading" && (
          <motion.div key="loading" {...fadeIn}>
            <Card>
              <CardContent className="flex items-center gap-3 p-5">
                <Loader2 className="size-5 animate-spin text-accent-400" />
                <div className="flex flex-col gap-0.5">
                  <span className="text-[13px] font-medium text-fg-100">Importing pack…</span>
                  <span className="text-[12px] text-fg-500">
                    Validating cursor files and mapping system slots.
                  </span>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {status.kind === "success" && (
          <motion.div key="success" {...fadeIn}>
            <Card className="border-success/30">
              <CardContent className="flex flex-col gap-5 p-6">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex size-11 items-center justify-center rounded-xl bg-success/15 ring-1 ring-inset ring-success/25">
                      <CheckCircle2 className="size-5 text-success" />
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[15px] font-semibold tracking-tight text-fg-100">
                        {status.outcome.pack.name} installed
                      </span>
                      <span className="text-[12px] text-fg-400">
                        v{status.outcome.pack.version} · ready to preview and apply
                      </span>
                    </div>
                  </div>
                  <Badge variant="success">Done</Badge>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <Stat icon={Files} label="Cursor files" value={status.outcome.filesFound} />
                  <Stat
                    icon={MousePointerClick}
                    label="Mapped slots"
                    value={status.outcome.mappedSlots}
                  />
                  <Stat icon={Copy} label="Warnings" value={status.outcome.warnings.length} />
                </div>

                {duplicatePack && (
                  <div className="flex items-start gap-3 rounded-xl border border-warning/25 bg-warning/10 p-3.5">
                    <Info className="mt-0.5 size-4 shrink-0 text-warning" />
                    <p className="text-[12px] leading-relaxed text-fg-200">
                      <span className="font-medium text-warning">Possible duplicate</span> — this
                      pack closely matches the already-installed{" "}
                      <button
                        className="font-medium text-accent-300 underline-offset-2 hover:underline"
                        onClick={() => setView("packs")}
                      >
                        {duplicatePack.name}
                      </button>
                      . You can delete the new copy at any time.
                    </p>
                  </div>
                )}

                {status.outcome.warnings.length > 0 && (
                  <div className="flex flex-col gap-2">
                    {status.outcome.warnings.map((w, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-2 rounded-lg border border-border-subtle bg-surface/40 px-3 py-2.5"
                      >
                        <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" />
                        <span className="text-[12px] leading-relaxed text-fg-400">{w}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border-subtle pt-4">
                  <Button variant="ghost" className="gap-1.5" onClick={() => setStatus({ kind: "idle" })}>
                    <FolderDown className="size-4" /> Import another
                  </Button>
                  <Button
                    variant="secondary"
                    className="gap-1.5"
                    onClick={() => {
                      useNavigationStore.getState().openPreview(status.outcome.pack.id);
                    }}
                  >
                    <MousePointerClick className="size-4" /> Preview pack
                  </Button>
                  <Button
                    className="gap-1.5"
                    onClick={() => {
                      useNavigationStore.getState().setView("packs");
                    }}
                  >
                    View packs <ArrowRight className="size-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {status.kind === "error" && (
          <motion.div key="error" {...fadeIn}>
            <Card className="border-danger/30">
              <CardContent className="flex items-start gap-3 p-5">
                <AlertTriangle className="mt-0.5 size-5 shrink-0 text-danger" />
                <div className="flex flex-1 flex-col gap-0.5">
                  <span className="text-[13px] font-medium text-fg-100">Import failed</span>
                  <span className="text-[12px] leading-relaxed text-fg-400">
                    {status.error.message}
                    {status.error.detail ? ` — ${status.error.detail}` : ""}
                  </span>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setStatus({ kind: "idle" })}>
                  Dismiss
                </Button>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

const fadeIn = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
  transition: { duration: 0.3, ease: [0.16, 1, 0.3, 1] as const },
};

function Stat({ icon: Icon, label, value }: { icon: typeof Files; label: string; value: number }) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-border-subtle bg-surface/40 px-3 py-2.5">
      <Icon className={cn("size-4 shrink-0 text-fg-400")} />
      <div className="flex flex-col leading-none">
        <span className="text-[15px] font-semibold text-fg-100">{value}</span>
        <span className="mt-0.5 text-[10px] uppercase tracking-wider text-fg-500">{label}</span>
      </div>
    </div>
  );
}
