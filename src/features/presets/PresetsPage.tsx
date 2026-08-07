import { useState } from "react";
import { motion } from "framer-motion";
import {
  Bookmark,
  Plus,
  Play,
  Trash2,
  Pencil,
  Download,
  Upload,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Check,
  X,
} from "lucide-react";
import { open, save } from "@tauri-apps/plugin-dialog";
import type { BridgeError, CursorPreset } from "@/lib/types";
import { useAppStore } from "@/store";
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

interface PresetRowProps {
  preset: CursorPreset;
}

function PresetRow({ preset }: PresetRowProps) {
  const renamePreset = useAppStore((s) => s.renamePreset);
  const deletePreset = useAppStore((s) => s.deletePreset);
  const applyPreset = useAppStore((s) => s.applyPreset);
  const exportPreset = useAppStore((s) => s.exportPreset);
  const supportsApply = useAppStore((s) => s.platform?.supportsSystemCursor ?? false);
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState(preset.name);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<BridgeError | null>(null);

  async function saveRename() {
    const name = editValue.trim();
    if (!name || name === preset.name) {
      setEditing(false);
      return;
    }
    setBusy(true);
    const res = await renamePreset(preset.id, name);
    if (!res.ok) setError(res.error);
    setBusy(false);
    setEditing(false);
  }

  async function handleDelete() {
    if (!confirmingDelete) {
      setConfirmingDelete(true);
      window.setTimeout(() => setConfirmingDelete(false), 3500);
      return;
    }
    setBusy(true);
    const res = await deletePreset(preset.id);
    if (!res.ok) setError(res.error);
    setBusy(false);
    setConfirmingDelete(false);
  }

  async function handleExport() {
    const path = await save({
      title: "Export preset",
      defaultPath: `${preset.name.replace(/[^\w\- ]+/g, "").trim() || "preset"}.cursorx.json`,
      filters: [{ name: "CursorX preset", extensions: ["json"] }],
    });
    if (!path) return;
    setBusy(true);
    const res = await exportPreset(preset.id, path);
    if (!res.ok) setError(res.error);
    setBusy(false);
  }

  async function handleApply() {
    setBusy(true);
    setError(null);
    const res = await applyPreset(preset.id);
    if (!res.ok) setError(res.error);
    setBusy(false);
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-surface/40 px-4 py-3">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-500/15">
          <Bookmark className="size-4 text-accent-300" />
        </div>
        <div className="flex min-w-0 flex-col">
          {editing ? (
            <div className="flex items-center gap-2">
              <input
                autoFocus
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void saveRename();
                  if (e.key === "Escape") setEditing(false);
                }}
                className="h-7 w-56 rounded-md border border-border-strong bg-bg-800 px-2 text-[13px] text-fg-100 focus:border-accent-500 focus:outline-none"
              />
              <Button size="iconSm" variant="ghost" onClick={() => void saveRename()} disabled={busy}>
                <Check className="size-4" />
              </Button>
              <Button size="iconSm" variant="ghost" onClick={() => setEditing(false)}>
                <X className="size-4" />
              </Button>
            </div>
          ) : (
            <>
              <span className="truncate text-[13px] font-medium text-fg-100">{preset.name}</span>
              <span className="flex items-center gap-2 text-[12px] text-fg-500">
                saved {formatDate(preset.createdAt)}
                <Badge variant="accent" className="px-1.5 py-0">
                  {preset.scheme.entries.length} slots
                </Badge>
              </span>
            </>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        {error && <AlertTriangle className="size-4 text-danger" />}
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5 text-fg-400"
          onClick={() => {
            setEditValue(preset.name);
            setEditing(true);
          }}
        >
          <Pencil className="size-4" /> Rename
        </Button>
        <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => void handleExport()} disabled={busy}>
          <Download className="size-4" /> Export
        </Button>
        <Button
          variant={confirmingDelete ? "destructive" : "ghost"}
          size="sm"
          className="gap-1.5"
          onClick={() => void handleDelete()}
          disabled={busy}
        >
          <Trash2 className="size-4" />
          {confirmingDelete ? "Confirm" : "Delete"}
        </Button>
        <Button
          size="sm"
          className="gap-1.5"
          onClick={() => void handleApply()}
          disabled={busy || !supportsApply}
          title={supportsApply ? undefined : "This platform cannot apply presets"}
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
          Apply
        </Button>
      </div>
    </div>
  );
}

export function PresetsPage() {
  const presets = useAppStore((s) => s.presets);
  const presetsLoading = useAppStore((s) => s.presetsLoading);
  const packs = useAppStore((s) => s.packs);
  const createPreset = useAppStore((s) => s.createPreset);
  const importPreset = useAppStore((s) => s.importPreset);
  const supportsApply = useAppStore((s) => s.platform?.supportsSystemCursor ?? false);

  const [name, setName] = useState("");
  const [packId, setPackId] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  function show(kind: "ok" | "error", text: string) {
    setFeedback({ kind, text });
    window.setTimeout(() => setFeedback(null), 5000);
  }

  async function handleCreate(fromPack: boolean) {
    const trimmed = name.trim();
    if (!trimmed) {
      show("error", "Enter a name for the preset first.");
      return;
    }
    if (fromPack && !packId) {
      show("error", "Select a pack to save from.");
      return;
    }
    setBusy(true);
    const res = await createPreset(trimmed, fromPack ? packId : undefined);
    setBusy(false);
    if (res.ok) {
      setName("");
      show("ok", `Preset "${res.data.name}" saved.`);
    } else {
      show("error", `${res.error.message}`);
    }
  }

  async function handleImport() {
    const path = await open({
      multiple: false,
      title: "Import a preset",
      filters: [{ name: "CursorX preset", extensions: ["json"] }],
    });
    if (!path) return;
    const picked = Array.isArray(path) ? path[0] : path;
    if (!picked) return;
    setBusy(true);
    const res = await importPreset(picked);
    setBusy(false);
    if (res.ok) show("ok", `Preset "${res.data.name}" imported.`);
    else show("error", `${res.error.message}`);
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
              <Bookmark className="size-5 text-accent-300" />
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-fg-100">Presets</h1>
            <Badge variant="accent">{presets.length}</Badge>
          </div>
          <p className="max-w-prose text-[13px] leading-relaxed text-fg-400">
            Save unlimited cursor presets, export them, and share or re-import them
            whenever you need.
          </p>
        </div>
        <Button variant="secondary" className="gap-2" onClick={() => void handleImport()} disabled={busy}>
          <Upload className="size-4" /> Import preset
        </Button>
      </div>

      {feedback && (
        <Card className={feedback.kind === "ok" ? "border-success/30" : "border-danger/30"}>
          <CardContent className="flex items-center gap-3 p-4">
            {feedback.kind === "ok" ? (
              <CheckCircle2 className="size-5 shrink-0 text-success" />
            ) : (
              <AlertTriangle className="size-5 shrink-0 text-danger" />
            )}
            <span className="text-[13px] text-fg-100">{feedback.text}</span>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="flex flex-col gap-4 p-6">
          <div className="flex flex-col gap-1">
            <h2 className="text-[15px] font-semibold tracking-tight text-fg-100">New preset</h2>
            <p className="text-[12px] text-fg-500">
              Capture the current system scheme, or build one from an installed pack.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void handleCreate(false)}
              placeholder="Preset name"
              className="h-9 w-64 rounded-lg border border-border-strong bg-bg-800 px-3 text-[13px] text-fg-100 placeholder:text-fg-500 focus:border-accent-500 focus:outline-none"
            />
            <Button
              className="gap-2"
              onClick={() => void handleCreate(false)}
              disabled={busy || !supportsApply}
              title={
                supportsApply
                  ? undefined
                  : "Saving the current scheme requires a platform that exposes it"
              }
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
              Save current scheme
            </Button>
            <div className="flex items-center gap-2">
              <select
                value={packId}
                onChange={(e) => setPackId(e.target.value)}
                className="h-9 rounded-lg border border-border-strong bg-bg-800 px-3 text-[13px] text-fg-100 focus:border-accent-500 focus:outline-none disabled:opacity-50"
                disabled={packs.length === 0}
              >
                <option value="">From pack…</option>
                {packs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <Button
                variant="secondary"
                onClick={() => void handleCreate(true)}
                disabled={busy || packs.length === 0}
              >
                Save
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {presetsLoading ? (
        <Card>
          <CardContent className="flex items-center gap-3 p-6 text-[13px] text-fg-400">
            <Loader2 className="size-4 animate-spin text-accent-400" /> Loading presets…
          </CardContent>
        </Card>
      ) : presets.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border-strong/50 bg-surface/30">
          <Bookmark className="size-10 text-fg-500" />
          <span className="text-[13px] font-medium text-fg-400">No presets yet</span>
          <p className="max-w-sm text-center text-[12px] leading-relaxed text-fg-500">
            Save the current scheme or one from a pack above, or import a preset file
            you have shared.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {presets.map((preset) => (
            <PresetRow key={preset.id} preset={preset} />
          ))}
        </div>
      )}
    </motion.div>
  );
}
