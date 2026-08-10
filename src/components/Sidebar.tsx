import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  useNavigationStore,
  NAV_ITEMS,
  type ViewId,
  type NavSection,
} from "@/store/navigation";
import { CursorXLogo } from "@/components/CursorXLogo";
import { Separator } from "@/components/ui/separator";
import { Kbd } from "@/components/ui/kbd";
import { useProfileStore } from "@/store/profile";
import { useGameStore } from "@/store/game";
import { getFrame } from "@/game/catalog";
import { AvatarFrameOverlay } from "@/components/game/AvatarFrameOverlay";
import { convertFileSrc } from "@tauri-apps/api/core";

const spring = { type: "spring", stiffness: 500, damping: 35 } as const;

interface SidebarProps {
  platformBadge: React.ReactNode;
}

const SECTION_LABEL: Record<NavSection, string> = {
  core: "Overview",
  game: "Arcade",
  tools: "Library",
};

export function Sidebar({ platformBadge }: SidebarProps) {
  const view = useNavigationStore((s) => s.view);
  const setView = useNavigationStore((s) => s.setView);

  let currentSection: NavSection | null = null;
  const groups = NAV_ITEMS.reduce<NavSection[]>((acc, item) => {
    const section = item.section ?? "tools";
    if (section !== currentSection) {
      currentSection = section;
      acc.push(section);
    }
    return acc;
  }, []);

  return (
    <aside className="z-20 flex h-full w-[236px] shrink-0 flex-col border-r border-border-subtle bg-bg-900/70 backdrop-blur-xl">
      {/* Brand mark */}
      <div className="flex h-16 items-center gap-2.5 px-5">
        <CursorXLogo />
        <div className="flex flex-col leading-none">
          <span className="text-[15px] font-semibold tracking-tight text-fg-100">
            Cursor<span className="text-accent-400">X</span>
          </span>
          <span className="mt-1 text-[9px] font-medium uppercase tracking-[0.16em] text-fg-500">
            Cursor Manager
          </span>
        </div>
      </div>

      <Separator className="mx-4" />

      {/* Navigation */}
      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 py-4">
        {groups.map((section) => (
          <div key={section} className="flex flex-col gap-0.5">
            <span className="px-3 pb-1 pt-3 text-[9px] font-bold uppercase tracking-[0.22em] text-fg-600 first:pt-0">
              {SECTION_LABEL[section]}
            </span>
            {NAV_ITEMS.filter((item) => (item.section ?? "tools") === section).map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setView(item.id as ViewId)}
                  className={cn(
                    "group relative flex h-9 items-center gap-3 rounded-lg px-3 text-[13px] font-medium transition-colors duration-150",
                    active
                      ? "text-fg-100"
                      : "text-fg-400 hover:bg-surface-hover hover:text-fg-200",
                  )}
                  aria-current={active ? "page" : undefined}
                >
                  <AnimatePresence>
                    {active && (
                      <motion.span
                        layoutId="nav-active-pill"
                        className="absolute inset-0 rounded-lg bg-surface-hover ring-1 ring-inset ring-accent-500/20"
                        transition={spring}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                      />
                    )}
                  </AnimatePresence>
                  <Icon
                    className={cn(
                      "relative z-10 size-4 transition-colors",
                      active ? "text-accent-400" : "text-fg-500 group-hover:text-fg-300",
                    )}
                  />
                  <span className="relative z-10 flex-1 text-left">{item.label}</span>
                  <Kbd className="relative z-10 opacity-0 transition-opacity group-hover:opacity-100">
                    ⌘{NAV_ITEMS.indexOf(item) + 1}
                  </Kbd>
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer / platform status */}
      <div className="flex flex-col gap-3 px-4 pb-4">
        <AccountChip />
        <Separator />
        {platformBadge}
      </div>
    </aside>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

/** Compact account status that jumps to the Profile page. */
function AccountChip() {
  const profile = useProfileStore((s) => s.profile);
  const setView = useNavigationStore((s) => s.setView);
  const view = useNavigationStore((s) => s.view);
  const equippedFrameId = useGameStore((s) => s.equippedFrame);
  const frame = equippedFrameId ? getFrame(equippedFrameId) : undefined;

  const label = profile ? profile.name : "Sign in";
  const sublabel = profile ? profile.email : "Google account";
  const initial = profile ? initials(profile.name) : "+";

  return (
    <button
      onClick={() => setView("profile")}
      className={cn(
        "flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors",
        view === "profile" ? "bg-surface-hover" : "hover:bg-surface-hover",
      )}
      title={profile ? `Signed in as ${profile.email}` : "Sign in with Google"}
    >
      <span className="relative block size-8 shrink-0">
        <span className="relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent-500/20 text-[12px] font-semibold text-accent-300 ring-1 ring-inset ring-accent-500/30">
          {profile?.avatar
            ? (() => {
                const src =
                  "__TAURI_INTERNALS__" in window
                    ? convertFileSrc(profile.avatar as string)
                    : profile.avatar;
                return <img src={src} alt="" className="size-full object-cover" />;
              })()
            : profile?.picture ? (
                <img src={profile.picture} alt="" className="size-full object-cover" />
              ) : (
                initial
              )}
        </span>
        <AvatarFrameOverlay frame={frame} />
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate text-[12px] font-medium text-fg-200">{label}</span>
        <span className="truncate text-[10px] text-fg-500">{sublabel}</span>
      </span>
    </button>
  );
}
