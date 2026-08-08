import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { AnimatePresence, motion } from "framer-motion";
import { Sidebar } from "@/components/Sidebar";
import { Badge } from "@/components/ui/badge";
import { Toaster } from "@/components/Toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAppStore, watchSystemTheme } from "@/store";
import { useNavigationStore, type ViewId } from "@/store/navigation";
import { useProfileStore } from "@/store/profile";
import { useOriginalsStore } from "@/store/originals";
import { useKeyboardShortcuts } from "@/lib/shortcuts";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { ProfilePage } from "@/features/profile/ProfilePage";
import { OriginalsPage } from "@/features/originals/OriginalsPage";
import { PacksPage } from "@/features/packs/PacksPage";
import { PreviewPage } from "@/features/preview/PreviewPage";
import { ImportPage } from "@/features/import/ImportPage";
import { PresetsPage } from "@/features/presets/PresetsPage";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { AboutPage } from "@/features/about/AboutPage";
import { ArcadePage } from "@/features/arcade/ArcadePage";
import { ClickerPage } from "@/features/clicker/ClickerPage";
import { StorePage } from "@/features/store/StorePage";
import { CollectionPage } from "@/features/collection/CollectionPage";
import { Hud } from "@/components/game/Hud";
import { EquippedCursorEffect } from "@/components/game/EquippedCursorEffect";
import { AchievementToast } from "@/components/game/AchievementToast";
import { useGameStore } from "@/store/game";

const PAGES: Record<string, React.ComponentType> = {
  dashboard: DashboardPage,
  profile: ProfilePage,
  originals: OriginalsPage,
  packs: PacksPage,
  preview: PreviewPage,
  import: ImportPage,
  presets: PresetsPage,
  settings: SettingsPage,
  about: AboutPage,
  arcade: ArcadePage,
  clicker: ClickerPage,
  casestore: StorePage,
  collection: CollectionPage,
};

function PlatformBadge() {
  const platform = useAppStore((s) => s.platform);
  const loading = useAppStore((s) => s.platformLoading);
  const error = useAppStore((s) => s.platformError);

  if (loading) {
    return (
      <Badge variant="default" className="justify-between">
        <span className="size-1.5 animate-pulse rounded-full bg-fg-500" />
        Detecting platform…
      </Badge>
    );
  }
  if (error || !platform) {
    return (
      <Badge variant="danger" className="justify-between">
        <span className="size-1.5 rounded-full bg-danger" />
        Platform error
      </Badge>
    );
  }
  return (
    <Badge
      variant={platform.supportsSystemCursor ? "success" : "warning"}
      className="justify-between"
      title={platform.limitation}
    >
      <span
        className={`size-1.5 rounded-full ${
          platform.supportsSystemCursor ? "bg-success" : "bg-warning"
        }`}
      />
      {platform.osLabel}
    </Badge>
  );
}

export default function App() {
  const bootstrap = useAppStore((s) => s.bootstrap);
  const view = useNavigationStore((s) => s.view);
  const Page = PAGES[view] ?? DashboardPage;

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  // Whenever the active account changes (sign-in, sign-out, account switch),
  // reload every account-scoped collection so the previous user's data never
  // lingers and the new user's data appears immediately.
  useEffect(() => {
    const unsubscribe = useProfileStore.subscribe((state, prev) => {
      if (state.profile?.id !== prev.profile?.id) {
        void useAppStore.getState().reloadAccountData();
        useGameStore.getState().hydrate();
        useOriginalsStore.getState().reloadFavorites();
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => watchSystemTheme(), []);

  // Start the Arcade game loop (minutes accrual + auto clicker).
  useEffect(() => {
    const stop = useGameStore.getState().start();
    return () => stop();
  }, []);

  // The tray's "Settings" action asks the frontend to open the Settings page.
  useEffect(() => {
    if (typeof window === "undefined" || !("__TAURI_INTERNALS__" in window)) return;
    let unlisten: (() => void) | undefined;
    void listen<string>("navigate", (event) => {
      useNavigationStore.getState().setView(event.payload as ViewId);
    }).then((fn) => {
      unlisten = fn;
    });
    return () => unlisten?.();
  }, []);

  useKeyboardShortcuts();

  return (
    <TooltipProvider delayDuration={400}>
      <div className="flex h-screen w-screen overflow-hidden bg-bg-950">
        {/* Ambient background glow — adapts to the active theme */}
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-0"
          style={{
            background:
              "radial-gradient(60% 50% at 15% 0%, color-mix(in srgb, var(--color-violet-glow) 12%, transparent) 0%, transparent 60%), radial-gradient(50% 40% at 90% 100%, color-mix(in srgb, var(--color-cyan-glow) 8%, transparent) 0%, transparent 60%)",
          }}
        />

        <Sidebar platformBadge={<PlatformBadge />} />

        <main className="relative z-10 flex min-w-0 flex-1 flex-col">
          {/* Arcade status bar — Minutes · Coins · Equipped cursor */}
          <Hud />
          <div className="flex-1 overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.div
                key={view}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="h-full"
              >
                <Page />
              </motion.div>
            </AnimatePresence>
          </div>
        </main>

        <Toaster />

        {/* Arcade global behaviors */}
        <EquippedCursorEffect />
        <AchievementToast />
      </div>
    </TooltipProvider>
  );
}