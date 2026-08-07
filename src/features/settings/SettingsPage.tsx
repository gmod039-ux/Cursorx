import { useState } from "react";
import { motion } from "framer-motion";
import { Settings, Palette, Zap, Cpu, Loader2, Monitor, MousePointer } from "lucide-react";
import { useAppStore } from "@/store";
import { openAccessibilitySettings } from "@/lib/bridge";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

interface RowProps {
  title: string;
  description: string;
  children: React.ReactNode;
}

function Row({ title, description, children }: RowProps) {
  return (
    <div className="flex items-center justify-between gap-6 py-3">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[13px] font-medium text-fg-100">{title}</span>
        <span className="max-w-md text-[12px] leading-relaxed text-fg-500">{description}</span>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Section({ icon: Icon, title, children }: { icon: typeof Palette; title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardContent className="flex flex-col p-6">
        <div className="mb-2 flex items-center gap-2.5">
          <Icon className="size-4 text-accent-300" />
          <h2 className="text-[15px] font-semibold tracking-tight text-fg-100">{title}</h2>
        </div>
        <div className="divide-y divide-border-subtle">{children}</div>
      </CardContent>
    </Card>
  );
}

export function SettingsPage() {
  const settings = useAppStore((s) => s.settings);
  const settingsLoading = useAppStore((s) => s.settingsLoading);
  const platform = useAppStore((s) => s.platform);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const setAutoStart = useAppStore((s) => s.setAutoStart);
  const setTrayEnabled = useAppStore((s) => s.setTrayEnabled);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isMacos = platform?.platform === "macos";

  function flash(message: string) {
    setFeedback(message);
    window.setTimeout(() => setFeedback(null), 4000);
  }

  async function run(fn: () => Promise<{ ok: boolean; error?: { message: string } }>, okText: string) {
    setBusy(true);
    const res = await fn();
    setBusy(false);
    if (res.ok) flash(okText);
    else flash(res.error?.message ?? "Something went wrong");
  }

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
            <Settings className="size-5 text-accent-300" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-fg-100">Settings</h1>
          {settingsLoading && <Badge variant="accent">Loading…</Badge>}
        </div>
        <p className="max-w-prose text-[13px] leading-relaxed text-fg-400">
          Configure appearance, backup behavior, launch options, and platform-specific
          cursor settings.
        </p>
      </div>

      {feedback && (
        <Card className="border-info/30">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="text-[13px] text-fg-100">{feedback}</span>
          </CardContent>
        </Card>
      )}

      <Section icon={Palette} title="Appearance">
        <Row
          title="Theme"
          description="Dark and light palettes are built in; system follows your OS preference."
        >
          <select
            value={settings.themeMode}
            disabled={busy}
            onChange={(e) =>
              void run(
                () =>
                  updateSettings({
                    themeMode: e.target.value as "dark" | "light" | "system",
                  }),
                "Theme mode updated.",
              )
            }
            className="h-9 rounded-lg border border-border-strong bg-bg-800 px-3 text-[13px] text-fg-100 focus:border-accent-500 focus:outline-none disabled:opacity-50"
          >
            <option value="dark">Dark</option>
            <option value="light">Light</option>
            <option value="system">System</option>
          </select>
        </Row>
      </Section>

      <Section icon={Zap} title="Behavior">
        <Row
          title="Automatic backups"
          description="Snapshot the current scheme before every apply or restore."
        >
          <Switch
            checked={settings.backupEnabled}
            disabled={busy}
            onCheckedChange={(v) =>
              void run(
                () => updateSettings({ backupEnabled: v }),
                v ? "Backups enabled." : "Backups disabled.",
              )
            }
          />
        </Row>
        <Row
          title="Keep backups"
          description="Number of automatic snapshots to retain on disk. Older ones are pruned."
        >
          <input
            type="number"
            min={1}
            max={100}
            value={settings.backupsKeep}
            disabled={busy}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v) && v >= 1) {
                void run(
                  () => updateSettings({ backupsKeep: Math.min(100, Math.floor(v)) }),
                  "Backup retention updated.",
                );
              }
            }}
            className="h-9 w-20 rounded-lg border border-border-strong bg-bg-800 px-3 text-center text-[13px] text-fg-100 focus:border-accent-500 focus:outline-none disabled:opacity-50"
          />
        </Row>
        <Row
          title="Launch at sign-in"
          description="Start CursorX automatically when you log in."
        >
          <Switch
            checked={settings.autoStart}
            disabled={busy}
            onCheckedChange={(v) =>
              void run(
                () => setAutoStart(v),
                v ? "Auto-start enabled." : "Auto-start disabled.",
              )
            }
          />
        </Row>
        <Row
          title="System tray"
          description="Keep CursorX in the tray. Closing the window then hides it instead of quitting."
        >
          <Switch
            checked={settings.trayEnabled}
            disabled={busy}
            onCheckedChange={(v) =>
              void run(
                () => setTrayEnabled(v),
                v ? "Tray enabled." : "Tray disabled.",
              )
            }
          />
        </Row>
        <Row
          title="Start minimized"
          description="Open hidden in the tray. Requires the system tray to be enabled."
        >
          <Switch
            checked={settings.startMinimized}
            disabled={busy || !(settings.trayEnabled)}
            onCheckedChange={(v) =>
              void run(
                () => updateSettings({ startMinimized: v }),
                v ? "Start minimized enabled." : "Start minimized disabled.",
              )
            }
          />
        </Row>
      </Section>

      <Section icon={Cpu} title="Platform">
        {isMacos ? (
          <Row
            title="macOS accessibility"
            description="Open the Accessibility settings pane to configure cursor size and color."
          >
            <Button
              variant="secondary"
              className="gap-2"
              onClick={() =>
                void run(async () => {
                  const res = await openAccessibilitySettings();
                  return { ok: res.ok, error: res.ok ? undefined : res.error };
                }, "Opened macOS Accessibility settings.")
              }
            >
              <MousePointer className="size-4" /> Open accessibility settings
            </Button>
          </Row>
        ) : (
          <Row
            title="System cursor"
            description="This platform exposes a global cursor API, so pack apply and restore are fully supported."
          >
            <Badge variant="success" className="gap-1.5">
              <Monitor className="size-3" /> Available
            </Badge>
          </Row>
        )}
      </Section>

      {busy && (
        <div className="flex items-center gap-2 text-[12px] text-fg-500">
          <Loader2 className="size-3.5 animate-spin text-accent-400" /> Applying…
        </div>
      )}
    </motion.div>
  );
}
