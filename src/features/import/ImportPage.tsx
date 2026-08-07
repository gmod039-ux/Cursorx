import { useState } from "react";
import { motion } from "framer-motion";
import { FolderDown, FolderOpen, FileArchive, Loader2, CheckCircle2, AlertTriangle, ArrowRight } from "lucide-react";
import { open } from "@tauri-apps/plugin-dialog";
import { installPackFromFolder, installPackFromZip } from "@/lib/bridge";
import type { BridgeError, CursorPack } from "@/lib/types";
import { useAppStore } from "@/store";
import { useNavigationStore } from "@/store/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

type ImportStatus =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "success"; pack: CursorPack }
  | { kind: "error"; error: BridgeError };

interface ImportCardProps {
  title: string;
  description: string;
  icon: typeof FolderOpen;
  onPick: () => void;
}

function ImportCard({ title, description, icon: Icon, onPick }: ImportCardProps) {
  return (
    <Card className="transition-colors duration-200 hover:border-border-strong">
      <CardContent className="flex flex-col gap-4 p-6">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-accent-500/15">
            <Icon className="size-5 text-accent-300" />
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[15px] font-semibold tracking-tight text-fg-100">{title}</span>
            <span className="text-[12px] leading-relaxed text-fg-400">{description}</span>
          </div>
        </div>
        <Button onClick={onPick} variant="secondary" className="self-start">
          Choose source <ArrowRight className="size-4" />
        </Button>
      </CardContent>
    </Card>
  );
}

export function ImportPage() {
  const refreshPacks = useAppStore((s) => s.refreshPacks);
  const setView = useNavigationStore((s) => s.setView);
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
      setStatus({ kind: "success", pack: res.data });
    } else {
      setStatus({ kind: "error", error: res.error });
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="flex h-full flex-col gap-6 overflow-y-auto p-8"
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl glass-card">
            <FolderDown className="size-5 text-accent-300" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-fg-100">Import</h1>
        </div>
        <p className="max-w-prose text-[13px] leading-relaxed text-fg-400">
          Import cursor packs from a folder or a ZIP archive. CursorX validates the
          files, maps them to system slots, and organizes them automatically.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <ImportCard
          title="From a folder"
          description="Pick an unpacked folder containing .cur, .ani, or .ico files."
          icon={FolderOpen}
          onPick={() => void runImport("folder")}
        />
        <ImportCard
          title="From a ZIP archive"
          description="Pick a .zip cursor theme. CursorX extracts and organizes it for you."
          icon={FileArchive}
          onPick={() => void runImport("zip")}
        />
      </div>

      {status.kind === "loading" && (
        <Card>
          <CardContent className="flex items-center gap-3 p-5">
            <Loader2 className="size-5 animate-spin text-accent-400" />
            <span className="text-[13px] text-fg-200">Importing and validating cursor files…</span>
          </CardContent>
        </Card>
      )}

      {status.kind === "success" && (
        <Card className="border-success/30">
          <CardContent className="flex items-center justify-between gap-4 p-5">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="size-5 shrink-0 text-success" />
              <div className="flex flex-col">
                <span className="text-[13px] font-medium text-fg-100">
                  {status.pack.name} installed
                </span>
                <span className="text-[12px] text-fg-400">
                  {status.pack.scheme.entries.length} cursor slots mapped · {status.pack.version}
                </span>
              </div>
            </div>
            <Button variant="secondary" onClick={() => setView("packs")}>
              View packs
            </Button>
          </CardContent>
        </Card>
      )}

      {status.kind === "error" && (
        <Card className="border-danger/30">
          <CardContent className="flex items-start gap-3 p-5">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-danger" />
            <div className="flex flex-col gap-0.5">
              <span className="text-[13px] font-medium text-fg-100">Import failed</span>
              <span className="text-[12px] leading-relaxed text-fg-400">
                {status.error.message}
                {status.error.detail ? ` — ${status.error.detail}` : ""}
              </span>
            </div>
          </CardContent>
        </Card>
      )}
    </motion.div>
  );
}
