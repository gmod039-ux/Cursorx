import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Monitor,
  ShieldCheck,
  Cpu,
  ArrowRight,
  RotateCcw,
  Loader2,
  History,
  Trash2,
  Play,
  CheckCircle2,
  AlertTriangle,
  MousePointer2,
  Clock,
  Sparkles,
} from "lucide-react";
import { useAppStore } from "@/store";
import { useNavigationStore } from "@/store/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CursorXLogo } from "@/components/CursorXLogo";
import { formatDateTime, formatRelativeTime } from "@/lib/utils";
import type { BridgeError, CursorPack } from "@/lib/types";
import { ORIGINAL_PACKS } from "@/features/originals/catalog";
import { OriginalCard } from "@/features/originals/OriginalCard";

const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08 } },
};

const fadeUp = {
  hidden: { opacity: 0, y: 12 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] as const },
  },
};

function BackupRow({ id, createdAt, reason }: { id: string; createdAt: number; reason?: string }) {
  const restoreBackup = useAppStore((s) => s.restoreBackup);
  const deleteBackup = useAppStore((s) => s.deleteBackup);
  const supportsApply = useAppStore((s) => s.platform?.supportsSystemCursor ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<BridgeError | null>(null);

  async function run(fn: () => Promise<{ ok: boolean; error?: BridgeError }>) {
    setBusy(true);
    setError(null);
    const res = await fn();
    if (!res.ok) setError(res.error ?? { code: "unknown", message: "Operation failed" });
    setBusy(false);
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-surface/40 px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <History className="size-4 shrink-0 text-fg-500" />
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-[13px] font-medium text-fg-100">
            {reason ?? "Scheme snapshot"}
          </span>
          <span className="text-[12px] text-fg-500">{formatDateTime(createdAt)}</span>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {error && <AlertTriangle className="size-4 text-danger" />}
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5"
          onClick={() => void run(() => deleteBackup(id))}
          disabled={busy}
        >
          <Trash2 className="size-4" /> Delete
        </Button>
        <Button
          size="sm"
          className="gap-1.5"
          onClick={() => void run(() => restoreBackup(id))}
          disabled={busy || !supportsApply}
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
          Restore
        </Button>
      </div>
    </div>
  );
}

function RecentPackRow({ pack }: { pack: CursorPack }) {
  const openPreview = useNavigationStore((s) => s.openPreview);
  return (
    <button
      onClick={() => openPreview(pack.id)}
      className="group flex items-center gap-3 rounded-lg border border-border-subtle bg-surface/40 px-4 py-3 text-left transition-colors duration-150 hover:border-accent-500/40 hover:bg-surface/60"
    >
      <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent-500/15">
        <MousePointer2 className="size-4 text-accent-300" />
      </div>
      <div className="flex min-w-0 flex-col">
        <span className="truncate text-[13px] font-medium text-fg-100">{pack.name}</span>
        <span className="flex items-center gap-1 text-[11px] text-fg-500">
          <Clock className="size-3" />
          {pack.lastUsedAt ? `used ${formatRelativeTime(pack.lastUsedAt)}` : "never applied"}
        </span>
      </div>
      <span className="ml-auto text-[11px] text-fg-500 transition-colors group-hover:text-accent-300">
        Preview
      </span>
    </button>
  );
}

export function DashboardPage() {
  const platform = useAppStore((s) => s.platform);
  const loading = useAppStore((s) => s.platformLoading);
  const settings = useAppStore((s) => s.settings);
  const packs = useAppStore((s) => s.packs);
  const backups = useAppStore((s) => s.backups);
  const backupsLoading = useAppStore((s) => s.backupsLoading);
  const refreshBackups = useAppStore((s) => s.refreshBackups);
  const restoreDefaults = useAppStore((s) => s.restoreDefaults);
  const setView = useNavigationStore((s) => s.setView);
  const [restoring, setRestoring] = useState(false);
  const [actionMessage, setActionMessage] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);

  const activePack = packs.find((p) => p.id === settings?.lastActivePackId) ?? null;
  const supportsApply = platform?.supportsSystemCursor ?? false;

  const installedBySlug = useMemo(() => {
    const map = new Map<string, CursorPack>();
    for (const p of packs) {
      if (p.origin?.slug) map.set(p.origin.slug, p);
    }
    return map;
  }, [packs]);

  const featuredOriginals = useMemo(
    () =>
      ORIGINAL_PACKS.filter((p) => p.popular)
        .sort((a, b) => b.releasedAt - a.releasedAt)
        .slice(0, 4),
    [],
  );

  const newOriginals = useMemo(
    () => [...ORIGINAL_PACKS].sort((a, b) => b.releasedAt - a.releasedAt).slice(0, 4),
    [],
  );

  async function handleRestoreDefaults() {
    setRestoring(true);
    setActionMessage(null);
    const res = await restoreDefaults();
    if (res.ok) {
      setActionMessage({ kind: "ok", text: "System cursors restored to defaults." });
    } else {
      setActionMessage({ kind: "error", text: `${res.error.message}` });
    }
    setRestoring(false);
  }

  return (
    <motion.div
      variants={stagger}
      initial="hidden"
      animate="show"
      className="flex h-full flex-col gap-6 overflow-y-auto p-8"
    >
      {/* Hero */}
      <motion.div variants={fadeUp} className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <CursorXLogo className="size-12 rounded-2xl" />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-fg-100">
              Welcome to CursorX
            </h1>
            <p className="text-[13px] text-fg-400">
              Install, preview, organize, and switch cursor themes in seconds.
            </p>
          </div>
        </div>
      </motion.div>

      {/* Quick stats row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          {
            icon: Monitor,
            label: "Current theme",
            value: loading
              ? "…"
              : activePack
                ? activePack.name
                : settings?.lastActivePackId
                  ? "Pack"
                  : "System default",
            tone: "text-info",
          },
          {
            icon: ShieldCheck,
            label: "Backups",
            value: backupsLoading ? "…" : backups.length.toString(),
            tone: "text-success",
          },
          {
            icon: Cpu,
            label: "Platform",
            value: loading ? "…" : platform?.platform ?? "Unknown",
            tone: "text-accent-300",
          },
        ].map((stat) => (
          <motion.div key={stat.label} variants={fadeUp}>
            <Card className="transition-colors duration-200 hover:border-border-strong">
              <CardContent className="flex flex-col gap-2 p-5">
                <div className="flex items-center gap-2">
                  <stat.icon className={`size-4 ${stat.tone}`} />
                  <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-fg-500">
                    {stat.label}
                  </span>
                </div>
                <span className="text-lg font-semibold tracking-tight text-fg-100">
                  {stat.value}
                </span>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {actionMessage && (
        <motion.div variants={fadeUp}>
          <Card
            className={
              actionMessage.kind === "ok" ? "border-success/30" : "border-danger/30"
            }
          >
            <CardContent className="flex items-center gap-3 p-4">
              {actionMessage.kind === "ok" ? (
                <CheckCircle2 className="size-5 shrink-0 text-success" />
              ) : (
                <AlertTriangle className="size-5 shrink-0 text-danger" />
              )}
              <span className="text-[13px] text-fg-100">{actionMessage.text}</span>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Getting started */}
      <motion.div variants={fadeUp}>
        <Card>
          <CardContent className="flex flex-col gap-5 p-6">
            <div className="flex flex-col gap-1.5">
              <h2 className="text-[15px] font-semibold tracking-tight text-fg-100">
                Get started
              </h2>
              <p className="text-[13px] leading-relaxed text-fg-400">
                Import a cursor pack from a folder or ZIP, preview it live, then
                apply it with a single click. CursorX creates an automatic backup
                before every change.
              </p>
            </div>

            {platform && !platform.supportsSystemCursor && (
              <div className="flex items-start gap-3 rounded-lg border border-warning/25 bg-warning/10 p-3.5">
                <Badge variant="warning" className="mt-0.5 shrink-0">
                  Platform note
                </Badge>
                <p className="text-[13px] leading-relaxed text-warning/90">
                  {platform.limitation}
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <Button onClick={() => setView("import")} className="gap-2">
                Import a pack <ArrowRight className="size-4" />
              </Button>
              <Button variant="secondary" onClick={() => setView("packs")}>
                Browse installed packs
              </Button>
              {supportsApply && (
                <Button
                  variant="outline"
                  className="gap-2"
                  onClick={() => void handleRestoreDefaults()}
                  disabled={restoring}
                >
                  {restoring ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <RotateCcw className="size-4" />
                  )}
                  Restore defaults
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* CursorX Originals — featured collection */}
      <motion.div variants={fadeUp} className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-accent-300" />
              <h2 className="text-[15px] font-semibold tracking-tight text-fg-100">
                CursorX Originals
              </h2>
              <Badge variant="accent">{ORIGINAL_PACKS.length} designs</Badge>
            </div>
            <p className="text-[12px] text-fg-500">
              A premium built-in collection — install, collect, and apply curated designs.
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 text-fg-400"
            onClick={() => setView("originals")}
          >
            Browse collection <ArrowRight className="size-4" />
          </Button>
        </div>

        {/* Featured picks */}
        <div className="flex flex-col gap-2">
          <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-fg-500">
            Featured
          </span>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {featuredOriginals.map((def) => (
              <OriginalCard
                key={def.id}
                pack={def}
                compact
                installed={installedBySlug.get(def.id)}
                onOpenDetail={() => setView("originals")}
              />
            ))}
          </div>
        </div>

        {/* New releases */}
        <div className="flex flex-col gap-2">
          <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-fg-500">
            New releases
          </span>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {newOriginals.map((def) => (
              <OriginalCard
                key={def.id}
                pack={def}
                compact
                installed={installedBySlug.get(def.id)}
                onOpenDetail={() => setView("originals")}
              />
            ))}
          </div>
        </div>
      </motion.div>

      {/* Recent packs */}
      {packs.length > 0 && (
        <motion.div variants={fadeUp}>
          <Card>
            <CardContent className="flex flex-col gap-4 p-6">
              <div className="flex items-center justify-between">
                <div className="flex flex-col gap-1">
                  <h2 className="text-[15px] font-semibold tracking-tight text-fg-100">
                    Recently used
                  </h2>
                  <p className="text-[12px] text-fg-500">
                    Packs you applied or used most recently.
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1.5 text-fg-400"
                  onClick={() => setView("packs")}
                >
                  All packs <ArrowRight className="size-4" />
                </Button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[...packs]
                  .sort((a, b) => (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0))
                  .slice(0, 4)
                  .map((pack) => (
                    <RecentPackRow key={pack.id} pack={pack} />
                  ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Backups */}
      <motion.div variants={fadeUp}>
        <Card>
          <CardContent className="flex flex-col gap-4 p-6">
            <div className="flex items-center justify-between">
              <div className="flex flex-col gap-1">
                <h2 className="text-[15px] font-semibold tracking-tight text-fg-100">
                  Automatic backups
                </h2>
                <p className="text-[12px] text-fg-500">
                  Snapshot of the active scheme before every change. Restore any
                  of them to roll back.
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5 text-fg-400"
                onClick={() => void refreshBackups()}
              >
                <History className="size-4" /> Refresh
              </Button>
            </div>

            {backupsLoading ? (
              <div className="flex items-center gap-3 py-6 text-[13px] text-fg-400">
                <Loader2 className="size-4 animate-spin text-accent-400" /> Loading backups…
              </div>
            ) : backups.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border-strong/50 bg-surface/30 py-8 text-center">
                <span className="text-[12px] text-fg-500">
                  No backups yet — they are created automatically before each apply.
                </span>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {backups.slice(0, 5).map((backup) => (
                  <BackupRow
                    key={backup.id}
                    id={backup.id}
                    createdAt={backup.createdAt}
                    reason={backup.reason}
                  />
                ))}
                {backups.length > 5 && (
                  <span className="text-center text-[12px] text-fg-500">
                    +{backups.length - 5} more backups kept on disk
                  </span>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
