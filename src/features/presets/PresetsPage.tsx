import { useMemo, useState } from "react";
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
  Star,
  Copy,
  Search,
} from "lucide-react";
import { open, save } from "@tauri-apps/plugin-dialog";
import type { BridgeError, CursorPreset } from "@/lib/types";
import { useAppStore } from "@/store";
import { useToastStore } from "@/store/toast";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface PresetRowProps {
  preset: CursorPreset;
}

function PresetRow({ preset }: PresetRowProps) {
  const renamePreset = useAppStore((s) => s.renamePreset);
  const deletePreset = useAppStore((s) => s.deletePreset);
  const applyPreset = useAppStore((s) => s.applyPreset);
  const exportPreset = useAppStore((s) => s.exportPreset);
  const duplicatePreset = useAppStore((s) => s.duplicatePreset);
  const togglePresetFavorite = useAppStore((s) => s.togglePresetFavorite);
  const toast = useToastStore((s) => s.toast);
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

  async function handleDuplicate() {
    setBusy(true);
    const res = await duplicatePreset(preset.id);
    setBusy(false);
    if (res.ok) toast("success", `Duplicated as "${res.data.name}".`);
    else setError(res.error);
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
    setBusy(false);
    if (res.ok) toast("success", `${preset.name} applied.`);
    else if (res.error) setError(res.error);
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
              <span className="flex items-center gap-2 truncate text-[13px] font-medium text-fg-100">
                <span className="truncate">{preset.name}</span>
                {preset.favorite && <Star className="size-3.5 shrink-0 fill-current text-amber-400" />}
              </span>
              <span className="flex items-center gap-2 text-[12px] text-fg-500">
                saved {new Date(preset.createdAt).toLocaleDateString()}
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
          size="iconSm"
          className="text-fg-500"
          title={preset.favorite ? "Remove from favorites" : "Add to favorites"}
          onClick={async () => {
            const res = await togglePresetFavorite(preset.id);
            if (res.ok) toast(res.data.favorite ? "success" : "info", res.data.favorite ? "Favorited" : "Unfavorited");
          }}
        >
          <Star className={cn("size-4", preset.favorite && "fill-current text-amber-400")} />
        </Button>
        <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => void handleDuplicate()} disabled={busy}>
          <Copy className="size-4" /> Duplicate
        </Button>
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
  const [query, setQuery] = useState("");
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return presets;
    return presets.filter((p) => p.name.toLowerCase().includes(q));
  }, [presets, query]);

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
      <PageHeader
        icon={Bookmark}
        title="Presets"
        description="Save unlimited cursor presets, export them, and share or re-import them whenever you need."
        badge={<Badge variant="accent">{presets.length}</Badge>}
        actions={
          <Button variant="secondary" className="gap-2" onClick={() => void handleImport()} disabled={busy}>
            <Upload className="size-4" /> Import preset
          </Button>
        }
      />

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
        <EmptyState
          icon={Bookmark}
          title="No presets yet"
          description="Save the current scheme or one from a pack above, or import a preset file you have shared."
        />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="relative max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-500" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search presets…"
              className="pl-9"
            />
          </div>
          {visible.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No presets match"
              description="Try a different search term."
            />
          ) : (
            <div className="flex flex-col gap-2">
              {visible.map((preset) => (
                <PresetRow key={preset.id} preset={preset} />
              ))}
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}
