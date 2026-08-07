import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sidebar } from "@/components/Sidebar";
import { Badge } from "@/components/ui/badge";
import { Toaster } from "@/components/Toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAppStore, watchSystemTheme } from "@/store";
import { useNavigationStore } from "@/store/navigation";
import { useKeyboardShortcuts } from "@/lib/shortcuts";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { OriginalsPage } from "@/features/originals/OriginalsPage";
import { PacksPage } from "@/features/packs/PacksPage";
import { PreviewPage } from "@/features/preview/PreviewPage";
import { ImportPage } from "@/features/import/ImportPage";
import { PresetsPage } from "@/features/presets/PresetsPage";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { AboutPage } from "@/features/about/AboutPage";

const PAGES: Record<string, React.ComponentType> = {
  dashboard: DashboardPage,
  originals: OriginalsPage,
  packs: PacksPage,
  preview: PreviewPage,
  import: ImportPage,
  presets: PresetsPage,
  settings: SettingsPage,
  about: AboutPage,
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

  useEffect(() => watchSystemTheme(), []);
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
      </div>
    </TooltipProvider>
  );
}