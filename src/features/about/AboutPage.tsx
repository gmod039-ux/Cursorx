import { motion } from "framer-motion";
import { Info, Heart } from "lucide-react";
import pkg from "../../../package.json";
import { useAppStore } from "@/store";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CursorXLogo } from "@/components/CursorXLogo";

const TECH = [
  { name: "Tauri 2", role: "Desktop shell" },
  { name: "Rust", role: "Backend & storage" },
  { name: "React 19", role: "UI" },
  { name: "TypeScript", role: "Frontend types" },
  { name: "Vite", role: "Bundler" },
  { name: "Zustand", role: "State" },
  { name: "Tailwind CSS", role: "Styling" },
  { name: "Framer Motion", role: "Motion" },
];

export function AboutPage() {
  const platform = useAppStore((s) => s.platform);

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
            <Info className="size-5 text-accent-300" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-fg-100">About</h1>
        </div>
        <p className="max-w-prose text-[13px] leading-relaxed text-fg-400">
          Version information, credits, licenses, and the technologies powering CursorX.
        </p>
      </div>

      <Card>
        <CardContent className="flex items-center gap-5 p-6">
          <CursorXLogo className="size-16 rounded-2xl" />
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2.5">
              <span className="text-xl font-semibold tracking-tight text-fg-100">
                Cursor<span className="text-accent-400">X</span>
              </span>
              <Badge variant="accent">v{pkg.version}</Badge>
            </div>
            <p className="max-w-lg text-[13px] leading-relaxed text-fg-400">
              A modern cursor manager for Windows and macOS. Install, preview,
              organize, and switch cursor themes in seconds — with automatic backups
              before every change.
            </p>
            <span className="text-[12px] text-fg-500">
              {pkg.name} · identifier {platform ? "com.cursorx.app" : "com.cursorx.app"}
            </span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-4 p-6">
          <h2 className="text-[15px] font-semibold tracking-tight text-fg-100">
            Technology
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {TECH.map((t) => (
              <div
                key={t.name}
                className="flex flex-col gap-0.5 rounded-lg border border-border-subtle bg-surface/40 px-4 py-3"
              >
                <span className="text-[13px] font-medium text-fg-100">{t.name}</span>
                <span className="text-[11px] text-fg-500">{t.role}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex items-center gap-3 p-6">
          <Heart className="size-4 shrink-0 text-danger" />
          <p className="text-[12px] leading-relaxed text-fg-500">
            CursorX is free and open source. Cursor icons are the property of their
            respective authors; cursor packs are provided by their creators under their
            own licenses.
          </p>
        </CardContent>
      </Card>
    </motion.div>
  );
}
