import { motion } from "framer-motion";
import { Monitor, ShieldCheck, Cpu, ArrowRight } from "lucide-react";
import { useAppStore } from "@/store";
import { useNavigationStore } from "@/store/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CursorXLogo } from "@/components/CursorXLogo";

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

export function DashboardPage() {
  const platform = useAppStore((s) => s.platform);
  const loading = useAppStore((s) => s.platformLoading);
  const setView = useNavigationStore((s) => s.setView);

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
            value: loading ? "…" : platform?.osLabel ?? "Unavailable",
            tone: "text-info",
          },
          {
            icon: ShieldCheck,
            label: "Backups",
            value: "Automatic",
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
              <Button
                variant="secondary"
                onClick={() => setView("packs")}
              >
                Browse installed packs
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}