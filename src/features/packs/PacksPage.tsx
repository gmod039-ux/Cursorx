import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  MousePointer2,
  Trash2,
  FolderOpen,
  FileArchive,
  Eye,
  Play,
  Search,
  Star,
  Clock,
  LayoutGrid,
  ArrowDownWideNarrow,
  Sparkles,
} from "lucide-react";
import { useAppStore } from "@/store";
import { useNavigationStore } from "@/store/navigation";
import { useToastStore } from "@/store/toast";
import { PageHeader, EmptyState } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select } from "@/components/ui/select";
import { RarityBadge } from "@/components/RarityBadge";
import { OriginalArt } from "@/features/originals/art";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import type { BridgeError, CursorPack } from "@/lib/types";
import { formatDate, formatRelativeTime, cn } from "@/lib/utils";

type PackFilter = "all" | "favorites" | "recent";
type PackSort = "name" | "installed" | "recent";

const FILTERS: { id: PackFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "favorites", label: "Favorites" },
  { id: "recent", label: "Recent" },
];

function PackCard({ pack }: { pack: CursorPack }) {
  const applyPack = useAppStore((s) => s.applyPack);
  const togglePackFavorite = useAppStore((s) => s.togglePackFavorite);
  const openPreview = useNavigationStore((s) => s.openPreview);
  const toast = useToastStore((s) => s.toast);
  const supportsApply = useAppStore((s) => s.platform?.supportsSystemCursor ?? false);
  const activePackId = useAppStore((s) => s.settings.lastActivePackId);
  const [busy, setBusy] = useState(false);
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState<BridgeError | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [favoriteBusy, setFavoriteBusy] = useState(false);

  const isActive = activePackId === pack.id;
  const slotCount = pack.scheme.entries.length;
  const hasUsableScheme = slotCount > 0;

  async function handleApply() {
    setApplying(true);
    setApplyError(null);
    const res = await applyPack(pack.id);
    setApplying(false);
    if (res.ok) {
      toast("success", `${pack.name} applied`, `${res.data.slotsChanged} cursor slots updated.`);
    } else {
      setApplyError(res.error);
    }
  }

  async function handleToggleFavorite() {
    setFavoriteBusy(true);
    const res = await togglePackFavorite(pack.id);
    setFavoriteBusy(false);
    if (res.ok) toast(pack.favorite ? "info" : "success", pack.favorite ? "Removed from favorites" : "Added to favorites");
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
    >
      <Card
        className={cn(
          "flex h-full flex-col gap-4 transition-colors duration-200 hover:border-border-strong",
          isActive && "border-accent-500/40",
        )}
      >
        <CardContent className="flex flex-1 flex-col gap-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-accent-500/15 ring-1 ring-inset ring-accent-500/20">
                {pack.origin ? (
                  <div className="flex size-full items-center justify-center bg-bg-800/40">
                    <OriginalArt art={pack.origin.art} className="size-9" />
                  </div>
                ) : (
                  <MousePointer2 className="size-5 text-accent-300" />
                )}
                {isActive && (
                  <span className="absolute -right-1 -top-1 size-2.5 rounded-full bg-success ring-2 ring-bg-900" />
                )}
              </div>
              <div className="flex min-w-0 flex-col gap-0.5">
                <span className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-fg-100">
                  <span className="truncate">{pack.name}</span>
                  {isActive && <Badge variant="success">Active</Badge>}
                </span>
                <span className="flex items-center gap-2 text-[12px] text-fg-400">
                  v{pack.version} · installed {formatDate(pack.installedAt)}
                </span>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                onClick={() => void handleToggleFavorite()}
                disabled={favoriteBusy}
                aria-label={pack.favorite ? "Remove from favorites" : "Add to favorites"}
                className={cn(
                  "rounded-lg p-1.5 transition-colors",
                  pack.favorite
                    ? "text-amber-400"
                    : "text-fg-500 hover:bg-surface-hover hover:text-fg-200",
                )}
              >
                <Star className={cn("size-4", pack.favorite && "fill-current")} />
              </button>
              <Badge variant={hasUsableScheme ? "accent" : "danger"}>
                {hasUsableScheme
                  ? `${slotCount} slot${slotCount === 1 ? "" : "s"}`
                  : "0 valid slots"}
              </Badge>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {pack.origin ? (
              <>
                <Badge variant="accent">
                  <Sparkles className="size-3" /> Originals
                </Badge>
                <RarityBadge rarity={pack.origin.rarity} />
              </>
            ) : (
              <Badge variant={pack.source.kind === "archive" ? "info" : "default"}>
                {pack.source.kind === "archive" ? (
                  <FileArchive className="size-3" />
                ) : (
                  <FolderOpen className="size-3" />
                )}
                {pack.source.kind}
              </Badge>
            )}
            {pack.lastUsedAt && (
              <Badge variant="default">
                <Clock className="size-3" /> used {formatRelativeTime(pack.lastUsedAt)}
              </Badge>
            )}
          </div>

          {applyError && (
            <div className="flex items-start gap-2 rounded-lg border border-danger/25 bg-danger/10 p-3">
              <span className="text-[12px] leading-relaxed text-danger">
                {applyError.message}
                {applyError.detail ? ` — ${applyError.detail}` : ""}
              </span>
            </div>
          )}

          {!hasUsableScheme && (
            <div className="flex items-start gap-2 rounded-lg border border-warning/25 bg-warning/10 p-3">
              <span className="text-[12px] leading-relaxed text-warning">
                This pack contains no usable cursor files. Re-import it or reinstall it from CursorX
                Originals.
              </span>
            </div>
          )}

          <div className="mt-auto flex items-center justify-between gap-3 border-t border-border-subtle pt-4">
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5 text-fg-400"
              onClick={() => openPreview(pack.id)}
            >
              <Eye className="size-4" /> Preview
            </Button>
            <div className="flex items-center gap-2">
              <Button
                variant={confirmDelete ? "destructive" : "ghost"}
                size="sm"
                className="gap-1.5"
                onClick={() => setConfirmDelete(true)}
                disabled={busy}
              >
                <Trash2 className="size-4" />
                {confirmDelete ? "Delete" : "Delete"}
              </Button>
              <Button
                size="sm"
                className="gap-1.5"
                onClick={() => void handleApply()}
                disabled={applying || !supportsApply || !hasUsableScheme}
                title={
                  !hasUsableScheme
                    ? "This pack contains no cursor files to apply"
                    : supportsApply
                      ? undefined
                      : "This platform cannot replace the system cursor"
                }
              >
                {applying ? <Spinner /> : <Play className="size-4" />}
                {isActive ? "Re-apply" : "Apply"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete “{pack.name}”?</DialogTitle>
            <DialogDescription>
              This permanently removes the pack and its cursor files from your library. The active
              system cursors are not affected.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const res = await useAppStore.getState().deletePack(pack.id);
                setBusy(false);
                setConfirmDelete(false);
                if (res.ok) toast("success", `${pack.name} deleted`);
                else toast("error", "Failed to delete pack", res.error.message);
              }}
            >
              {busy ? <Spinner /> : <Trash2 className="size-4" />} Delete pack
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}

function Spinner() {
  return <span className="size-4 animate-spin rounded-full border-2 border-fg-100/30 border-t-fg-100" />;
}

export function PacksPage() {
  const packs = useAppStore((s) => s.packs);
  const packsLoading = useAppStore((s) => s.packsLoading);
  const setView = useNavigationStore((s) => s.setView);
  const [filter, setFilter] = useState<PackFilter>("all");
  const [sort, setSort] = useState<PackSort>("installed");
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = packs.filter((p) => {
      if (filter === "favorites" && !p.favorite) return false;
      if (filter === "recent" && !p.lastUsedAt) return false;
      if (q && !p.name.toLowerCase().includes(q)) return false;
      return true;
    });
    list = [...list].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "recent") return (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0);
      return b.installedAt - a.installedAt;
    });
    return list;
  }, [packs, filter, sort, query]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="flex h-full flex-col gap-6 overflow-y-auto p-8"
    >
      <PageHeader
        icon={MousePointer2}
        title="Installed Packs"
        description="Cursor themes installed on this device. Search, favorite, and apply any pack with a single click."
        badge={<Badge variant="accent">{packs.length}</Badge>}
        actions={
          <Button onClick={() => setView("import")} className="gap-2">
            Import a pack
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-500" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search packs…"
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-1 rounded-lg border border-border-subtle bg-surface/40 p-1">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                "rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors",
                filter === f.id
                  ? "bg-surface-hover text-fg-100 shadow-sm"
                  : "text-fg-400 hover:text-fg-200",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <ArrowDownWideNarrow className="size-4 text-fg-500" />
          <Select
            value={sort}
            onChange={(e) => setSort(e.target.value as PackSort)}
            className="h-8 text-[12px]"
          >
            <option value="installed">Newest first</option>
            <option value="recent">Recently used</option>
            <option value="name">Name A–Z</option>
          </Select>
        </div>
      </div>

      {packsLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="flex flex-col gap-4 p-5">
                <div className="flex items-center gap-3">
                  <Skeleton className="size-10 rounded-xl" />
                  <div className="flex flex-1 flex-col gap-2">
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
                <Skeleton className="h-3 w-1/3" />
                <Skeleton className="h-8 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={query || filter !== "all" ? Search : MousePointer2}
          title={query || filter !== "all" ? "No packs match" : "No packs installed yet"}
          description={
            query || filter !== "all"
              ? "Try a different search term or clear the active filter."
              : "Import a cursor pack from a folder or a ZIP archive to get started."
          }
          action={
            <Button onClick={() => setView("import")} variant="secondary" className="gap-2">
              <LayoutGrid className="size-4" /> Import a pack
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((pack) => (
            <PackCard key={pack.id} pack={pack} />
          ))}
        </div>
      )}
    </motion.div>
  );
}
