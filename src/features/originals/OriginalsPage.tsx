import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Sparkles, ArrowDownWideNarrow, Wand2 } from "lucide-react";
import { useAppStore } from "@/store";
import {
  ORIGINAL_PACKS,
  ORIGINAL_CATEGORIES,
  ORIGINALS_COLLECTION,
  type OriginalCategoryId,
  type OriginalPackDef,
} from "@/features/originals/catalog";
import { OriginalCard } from "@/features/originals/OriginalCard";
import { OriginalDetailDialog } from "@/features/originals/OriginalDetailDialog";
import { PageHeader } from "@/components/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { RARITY_ORDER } from "@/lib/rarity";
import type { CursorPack } from "@/lib/types";

type SortMode = "featured" | "new" | "rarity";

const SORTS: { id: SortMode; label: string }[] = [
  { id: "featured", label: "Featured" },
  { id: "new", label: "New" },
  { id: "rarity", label: "Rarity" },
];

export function OriginalsPage() {
  const packs = useAppStore((s) => s.packs);
  const packsLoading = useAppStore((s) => s.packsLoading);
  const [category, setCategory] = useState<OriginalCategoryId | "all">("all");
  const [sort, setSort] = useState<SortMode>("featured");
  const [detail, setDetail] = useState<OriginalPackDef | null>(null);

  const installedBySlug = useMemo(() => {
    const map = new Map<string, CursorPack>();
    for (const p of packs) {
      if (p.origin?.slug) map.set(p.origin.slug, p);
    }
    return map;
  }, [packs]);

  const visible = useMemo(() => {
    let list = category === "all" ? [...ORIGINAL_PACKS] : ORIGINAL_PACKS.filter((p) => p.category === category);
    if (sort === "new") list = [...list].sort((a, b) => b.releasedAt - a.releasedAt);
    else if (sort === "rarity") {
      list = [...list].sort(
        (a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity),
      );
    } else {
      list = [...list].sort((a, b) => Number(b.popular) - Number(a.popular) || b.releasedAt - a.releasedAt);
    }
    return list;
  }, [category, sort]);

  const installedCount = installedBySlug.size;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className="flex h-full flex-col gap-6 overflow-y-auto p-8"
    >
      <PageHeader
        icon={Sparkles}
        title={ORIGINALS_COLLECTION}
        description="A premium built-in cursor collection. Install, favorite, and apply curated designs — collect them like game cosmetics."
        badge={<Badge variant="accent">{ORIGINAL_PACKS.length} designs</Badge>}
      />

      {/* Hero strip */}
      <div className="flex flex-col gap-3 rounded-xl border border-accent-500/25 bg-accent-500/5 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <span className="text-[15px] font-semibold tracking-tight text-fg-100">
            Your collection starts here
          </span>
          <span className="text-[13px] leading-relaxed text-fg-400">
            {installedCount === 0
              ? "Install a design and it appears in Installed Packs, ready to preview and apply."
              : `${installedCount} of ${ORIGINAL_PACKS.length} designs installed — keep collecting!`}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 text-[12px] text-fg-500">
          <Wand2 className="size-4 text-accent-300" />
          Every design is original — inspired by genres, never copied.
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border-subtle bg-surface/40 p-1">
          <button
            onClick={() => setCategory("all")}
            className={cn(
              "rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors",
              category === "all" ? "bg-surface-hover text-fg-100 shadow-sm" : "text-fg-400 hover:text-fg-200",
            )}
          >
            All
          </button>
          {ORIGINAL_CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setCategory(c.id)}
              title={c.description}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors",
                category === c.id ? "bg-surface-hover text-fg-100 shadow-sm" : "text-fg-400 hover:text-fg-200",
              )}
            >
              <c.icon className="size-3.5" />
              {c.name}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <ArrowDownWideNarrow className="size-4 text-fg-500" />
          <Select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortMode)}
            className="h-8 text-[12px]"
          >
            {SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Grid */}
      {packsLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-72 animate-pulse rounded-xl border border-border-subtle bg-surface/40"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((def) => (
            <OriginalCard
              key={def.id}
              pack={def}
              installed={installedBySlug.get(def.id)}
              onOpenDetail={setDetail}
            />
          ))}
        </div>
      )}

      {detail && (
        <OriginalDetailDialog
          pack={detail}
          installed={installedBySlug.get(detail.id)}
          open={true}
          onOpenChange={(open) => {
            if (!open) setDetail(null);
          }}
        />
      )}
    </motion.div>
  );
}
