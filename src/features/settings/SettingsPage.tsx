import { useState } from "react";
import { motion } from "framer-motion";
import { open } from "@tauri-apps/plugin-dialog";
import {
  Settings,
  Palette,
  Zap,
  Cpu,
  Loader2,
  Monitor,
  MousePointer,
  Check,
  Sparkles,
  Layers,
  Wrench,
  RotateCcw,
  Info,
  Activity,
  ImagePlus,
} from "lucide-react";
import { useAppStore } from "@/store";
import { getDiagnostics, openAccessibilitySettings, openDataFolder } from "@/lib/bridge";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select } from "@/components/ui/select";
import { THEMES, ACCENTS, BACKGROUND_PRESETS, type ThemeMode } from "@/lib/themes";
import { cn } from "@/lib/utils";
import { useToastStore } from "@/store/toast";
import type { Diagnostics } from "@/lib/types";

const isTauriRuntime =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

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

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof Palette;
  title: string;
  children: React.ReactNode;
}) {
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
  const setCloseToTray = useAppStore((s) => s.setCloseToTray);
  const setStartMinimized = useAppStore((s) => s.setStartMinimized);
  const setBackgroundImage = useAppStore((s) => s.setBackgroundImage);
  const resetBackground = useAppStore((s) => s.resetBackground);
  const restoreDefaults = useAppStore((s) => s.restoreDefaults);
  const toast = useToastStore((s) => s.toast);
  const [busy, setBusy] = useState(false);
  const [backgroundBusy, setBackgroundBusy] = useState(false);
  const [diag, setDiag] = useState<Diagnostics | null>(null);
  const [diagLoading, setDiagLoading] = useState(false);
  const [diagError, setDiagError] = useState<string | null>(null);

  const guidance = platform?.applyGuidance;

  async function handleCollectDiagnostics() {
    setDiagLoading(true);
    setDiagError(null);
    const res = await getDiagnostics();
    setDiagLoading(false);
    if (res.ok) setDiag(res.data);
    else setDiagError(res.error.message);
  }

  async function patch(patch: Parameters<typeof updateSettings>[0], okText: string) {
    setBusy(true);
    const res = await updateSettings(patch);
    setBusy(false);
    if (res.ok) toast("success", okText);
    else toast("error", "Settings update failed", res.error.message);
  }

  async function handleRestoreDefaults() {
    setBusy(true);
    const res = await restoreDefaults();
    setBusy(false);
    if (res.ok) toast("success", "Settings restored to defaults");
    else toast("error", "Could not reset", res.error.message);
  }

  async function handlePickBackground() {
    if (!isTauriRuntime) {
      toast("error", "Unavailable", "Custom backgrounds are a desktop-app feature.");
      return;
    }
    try {
      const selected = await open({
        multiple: false,
        directory: false,
        filters: [
          {
            name: "Images",
            extensions: ["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg"],
          },
        ],
      });
      if (!selected || typeof selected !== "string") return;
      setBackgroundBusy(true);
      const res = await setBackgroundImage(selected);
      setBackgroundBusy(false);
      if (res.ok) toast("success", "Background updated", "Your custom image is now the background.");
      else toast("error", "Could not set background", res.error.message);
    } catch (err) {
      setBackgroundBusy(false);
      toast("error", "Could not set background", String(err));
    }
  }

  async function handleResetBackground() {
    setBackgroundBusy(true);
    const res = await resetBackground();
    setBackgroundBusy(false);
    if (res.ok) toast("success", "Background reset", "Back to the default ambient background.");
    else toast("error", "Could not reset background", res.error.message);
  }

  const [previewThemeId, setPreviewThemeId] = useState<string>(settings.themeId);
  const previewTheme = THEMES.find((t) => t.id === previewThemeId) ?? THEMES[0];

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
          Configure appearance, behavior, backups, and platform-specific cursor settings.
        </p>
      </div>

      {/* Theme gallery */}
      <Card>
        <CardContent className="flex flex-col gap-5 p-6">
          <div className="flex items-center gap-2.5">
            <Palette className="size-4 text-accent-300" />
            <h2 className="text-[15px] font-semibold tracking-tight text-fg-100">Theme</h2>
            <Badge variant="accent" className="ml-auto">
              {settings.themeId === previewThemeId ? "Active" : "Previewing"}
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {THEMES.map((t) => {
              const active = settings.themeId === t.id;
              const previewing = previewThemeId === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => {
                    setPreviewThemeId(t.id);
                    if (!active) void patch({ themeId: t.id }, `Theme switched to ${t.name}.`);
                  }}
                  className={cn(
                    "group flex flex-col gap-2 rounded-xl border p-3 text-left transition-all duration-200",
                    previewing
                      ? "border-accent-500/50 bg-accent-500/10"
                      : "border-border-subtle bg-surface/40 hover:border-border-strong",
                  )}
                >
                  <div
                    className="flex h-14 w-full items-end gap-1 overflow-hidden rounded-lg p-1.5"
                    style={{
                      background: `linear-gradient(160deg, ${t.dark.bg900} 0%, ${t.dark.bg700} 100%)`,
                    }}
                  >
                    <span
                      className="h-2.5 w-1/3 rounded-full"
                      style={{ backgroundColor: t.dark.accent400 }}
                    />
                    <span
                      className="h-4 w-1/3 rounded-full"
                      style={{ backgroundColor: t.dark.accent500 }}
                    />
                    <span
                      className="h-6 w-1/3 rounded-full"
                      style={{ backgroundColor: t.dark.cyanGlow }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-[12px] font-medium text-fg-200">{t.name}</span>
                    {active && <Check className="size-3.5 shrink-0 text-accent-400" />}
                  </div>
                </button>
              );
            })}
          </div>
          {previewTheme && (
            <div className="flex items-center gap-2 rounded-lg border border-border-subtle bg-surface/40 px-3 py-2 text-[12px] text-fg-400">
              <Sparkles className="size-3.5 shrink-0 text-accent-300" />
              <span>
                <span className="font-medium text-fg-200">{previewTheme.name}</span> —{" "}
                {previewTheme.tagline}
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Accent picker */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-6">
          <div className="flex items-center gap-2.5">
            <Layers className="size-4 text-accent-300" />
            <h2 className="text-[15px] font-semibold tracking-tight text-fg-100">Accent color</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {Object.values(ACCENTS).map((a) => {
              const active = settings.accent === a.id;
              return (
                <button
                  key={a.id}
                  onClick={() => {
                    if (!active) void patch({ accent: a.id }, `Accent set to ${a.name}.`);
                  }}
                  title={a.name}
                  className={cn(
                    "flex size-9 items-center justify-center rounded-full ring-offset-2 ring-offset-bg-900 transition-all duration-150",
                    active ? "ring-2 ring-accent-300" : "hover:scale-110",
                  )}
                  style={{ backgroundColor: a.accent500 }}
                >
                  {active && <Check className="size-4 text-white" />}
                </button>
              );
            })}
            <span className="ml-2 text-[12px] text-fg-500">
              {Object.values(ACCENTS).find((a) => a.id === settings.accent)?.name ??
                settings.accent}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Background */}
      <Card>
        <CardContent className="flex flex-col gap-4 p-6">
          <div className="flex items-center gap-2.5">
            <Layers className="size-4 text-accent-300" />
            <h2 className="text-[15px] font-semibold tracking-tight text-fg-100">Background</h2>
            <Badge variant="accent" className="ml-auto">
              {settings.backgroundImage ? "Custom image" : "Preset"}
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {Object.values(BACKGROUND_PRESETS).map((p) => {
              const active =
                p.id !== "none" && !settings.backgroundImage
                  ? (settings.backgroundPreset ?? "none") === p.id
                  : p.id === "none" && !settings.backgroundImage && !settings.backgroundPreset;
              return (
                <button
                  key={p.id}
                  onClick={() => {
                    if (p.id === "none") {
                      if (settings.backgroundImage || settings.backgroundPreset) {
                        void handleResetBackground();
                      }
                      return;
                    }
                    if ((settings.backgroundPreset ?? "none") !== p.id) {
                      void patch(
                        { backgroundPreset: p.id, backgroundImage: undefined },
                        `Background set to ${p.name}.`,
                      );
                    }
                  }}
                  className={cn(
                    "group flex flex-col gap-2 rounded-xl border p-3 text-left transition-all duration-200",
                    active
                      ? "border-accent-500/50 bg-accent-500/10"
                      : "border-border-subtle bg-surface/40 hover:border-border-strong",
                  )}
                >
                  <div
                    className="relative flex h-14 w-full items-center justify-center overflow-hidden rounded-lg bg-bg-900"
                    style={
                      p.id === "none"
                        ? undefined
                        : { background: `${p.css} #0b0b12` }
                    }
                  >
                    {p.id === "none" ? (
                      <span className="text-[10px] font-medium uppercase tracking-wider text-fg-500">
                        Solid
                      </span>
                    ) : (
                      <span
                        className="absolute inset-0 opacity-0 transition-opacity group-hover:opacity-100"
                        style={{
                          background:
                            "radial-gradient(60% 80% at 50% 100%, color-mix(in srgb, var(--color-bg-950) 45%, transparent), transparent 70%)",
                        }}
                      />
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-[12px] font-medium text-fg-200">{p.name}</span>
                    {active && <Check className="size-3.5 shrink-0 text-accent-400" />}
                  </div>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="secondary"
              size="sm"
              className="gap-1.5"
              onClick={() => void handlePickBackground()}
              disabled={backgroundBusy}
            >
              {backgroundBusy ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
              Custom image…
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5"
              onClick={() => void handleResetBackground()}
              disabled={backgroundBusy}
            >
              {backgroundBusy ? <Loader2 className="size-4 animate-spin" /> : <RotateCcw className="size-4" />}
              Reset
            </Button>
            <span className="ml-auto text-[12px] text-fg-500">
              Backgrounds are saved per profile and follow the active theme.
            </span>
          </div>
        </CardContent>
      </Card>

      <Section icon={Palette} title="Appearance">
        <Row
          title="Theme mode"
          description="Dark and light palettes are built in; system follows your OS preference."
        >
          <Select
            value={settings.themeMode}
            disabled={busy}
            onChange={(e) =>
              void patch(
                { themeMode: e.target.value as ThemeMode },
                "Theme mode updated.",
              )
            }
          >
            <option value="dark">Dark</option>
            <option value="light">Light</option>
            <option value="system">System</option>
          </Select>
        </Row>
        <Row
          title="Reduce motion"
          description="Disable page and hover animations for a calmer, faster interface."
        >
          <Switch
            checked={!settings.animationsEnabled}
            disabled={busy}
            onCheckedChange={(v) =>
              void patch(
                { animationsEnabled: !v },
                v ? "Reduced motion enabled." : "Animations enabled.",
              )
            }
          />
        </Row>
        <Row
          title="Transparency"
          description="Use translucent surfaces and glass effects in the interface."
        >
          <Switch
            checked={settings.transparencyEnabled}
            disabled={busy}
            onCheckedChange={(v) =>
              void patch(
                { transparencyEnabled: v },
                v ? "Transparency enabled." : "Transparency disabled.",
              )
            }
          />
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
              void patch(
                { backupEnabled: v },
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
                void patch(
                  { backupsKeep: Math.min(100, Math.floor(v)) },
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
            onCheckedChange={(v) => {
              setBusy(true);
              void setAutoStart(v).then((res) => {
                setBusy(false);
                if (res.ok) toast("success", v ? "Auto-start enabled." : "Auto-start disabled.");
                else toast("error", "Could not update auto-start", res.error.message);
              });
            }}
          />
        </Row>
        <Row
          title="Close to tray"
          description="Keep CursorX running in the background when the window is closed. Disable to fully quit when closing."
        >
          <Switch
            checked={settings.closeToTray}
            disabled={busy}
            onCheckedChange={(v) => {
              setBusy(true);
              void setCloseToTray(v).then((res) => {
                setBusy(false);
                if (res.ok)
                  toast("success", v ? "Close to tray enabled." : "CursorX will quit when closed.");
                else toast("error", "Could not update setting", res.error.message);
              });
            }}
          />
        </Row>
        <Row
          title="Launch minimized"
          description="Start CursorX silently in the system tray instead of opening a window."
        >
          <Switch
            checked={settings.startMinimized}
            disabled={busy}
            onCheckedChange={(v) => {
              setBusy(true);
              void setStartMinimized(v).then((res) => {
                setBusy(false);
                if (res.ok)
                  toast(
                    "success",
                    v ? "Launch minimized enabled." : "Launch minimized disabled.",
                  );
                else toast("error", "Could not update setting", res.error.message);
              });
            }}
          />
        </Row>
        <Row
          title="Automatic updates"
          description="Check for new versions and install them in the background."
        >
          <Switch
            checked={settings.autoUpdates}
            disabled={busy}
            onCheckedChange={(v) =>
              void patch({ autoUpdates: v }, v ? "Updates enabled." : "Updates disabled.")
            }
          />
        </Row>
      </Section>

      <Section icon={Cpu} title="Platform">
        {guidance && (
          <div className="flex flex-col gap-2 py-3">
            <div
              className={cn(
                "flex items-start gap-2.5 rounded-lg border p-3.5",
                platform?.supportsSystemCursor
                  ? "border-success/25 bg-success/10"
                  : "border-warning/25 bg-warning/10",
              )}
            >
              {platform?.supportsSystemCursor ? (
                <Monitor className="mt-0.5 size-4 shrink-0 text-success" />
              ) : (
                <Info className="mt-0.5 size-4 shrink-0 text-warning" />
              )}
              <div className="flex min-w-0 flex-col gap-1">
                <span className="text-[13px] font-medium text-fg-100">{guidance.title}</span>
                <span className="text-[12px] leading-relaxed text-fg-400">
                  {guidance.message}
                </span>
                {guidance.steps?.length > 0 && (
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-[12px] text-fg-300">
                    {guidance.steps?.map((step, i) => (
                      <li key={i} className="flex gap-1.5">
                        <span className="shrink-0 text-accent-300">{i + 1}.</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {guidance.actionLabel && (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-1.5 w-fit gap-1.5"
                    onClick={async () => {
                      const res = await openAccessibilitySettings();
                      if (res.ok)
                        toast("success", "Opened macOS Accessibility settings.");
                      else toast("error", "Could not open settings", res.error.message);
                    }}
                  >
                    <MousePointer className="size-4" /> {guidance.actionLabel}
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
        <Row
          title="Data folder"
          description="Open the folder where CursorX stores packs, presets, and backups."
        >
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5"
            onClick={async () => {
              const res = await openDataFolder();
              if (!res.ok) toast("error", "Could not open folder", res.error.message);
            }}
          >
            <Monitor className="size-4" /> Open
          </Button>
        </Row>
      </Section>

      <Section icon={Cpu} title="Diagnostics">
        <div className="flex items-center justify-between gap-6 py-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-[13px] font-medium text-fg-100">Environment snapshot</span>
            <span className="max-w-md text-[12px] leading-relaxed text-fg-500">
              Gather the OS, data location, library counts, and any warnings to help
              troubleshoot issues.
            </span>
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="shrink-0 gap-1.5"
            onClick={() => void handleCollectDiagnostics()}
            disabled={diagLoading}
          >
            {diagLoading ? <Loader2 className="size-4 animate-spin" /> : <Activity className="size-4" />}
            {diag ? "Refresh" : "Collect"}
          </Button>
        </div>

        {diagError && (
          <p className="py-2 text-[12px] text-danger">Could not collect diagnostics — {diagError}</p>
        )}

        {diag && (
          <dl className="my-3 grid grid-cols-1 gap-x-8 gap-y-2 rounded-lg border border-border-subtle bg-surface/40 p-4 sm:grid-cols-2">
            <div className="flex justify-between gap-4">
              <dt className="text-[12px] text-fg-500">OS</dt>
              <dd className="text-right text-[12px] font-medium text-fg-200">
                {diag.platform.platform} · {diag.platform.osLabel}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[12px] text-fg-500">Provider</dt>
              <dd className="text-right text-[12px] font-medium text-fg-200">{diag.provider}</dd>
            </div>
            <div className="flex justify-between gap-4 sm:col-span-2">
              <dt className="text-[12px] text-fg-500">Data folder</dt>
              <dd className="break-all text-right text-[12px] font-medium text-fg-200">
                {diag.dataDir}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[12px] text-fg-500">Packs</dt>
              <dd className="text-right text-[12px] font-medium text-fg-200">{diag.packCount}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[12px] text-fg-500">Originals</dt>
              <dd className="text-right text-[12px] font-medium text-fg-200">
                {diag.originalCount}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[12px] text-fg-500">Presets</dt>
              <dd className="text-right text-[12px] font-medium text-fg-200">{diag.presetCount}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[12px] text-fg-500">Backups</dt>
              <dd className="text-right text-[12px] font-medium text-fg-200">{diag.backupCount}</dd>
            </div>
            <div className="flex justify-between gap-4 sm:col-span-2">
              <dt className="text-[12px] text-fg-500">Active pack</dt>
              <dd className="text-right text-[12px] font-medium text-fg-200">
                {diag.activePackName ?? "None"}
              </dd>
            </div>
            <div className="flex justify-between gap-4 sm:col-span-2">
              <dt className="text-[12px] text-fg-500">Theme</dt>
              <dd className="text-right text-[12px] font-medium text-fg-200">
                {diag.settings.themeId} · {diag.settings.themeMode} · accent {diag.settings.accent}
              </dd>
            </div>
            {diag.warnings.length > 0 && (
              <div className="flex flex-col gap-1 sm:col-span-2">
                <dt className="text-[12px] text-fg-500">Warnings</dt>
                {diag.warnings.map((w, i) => (
                  <dd key={i} className="flex items-start gap-1.5 text-[12px] text-warning">
                    <Info className="mt-0.5 size-3 shrink-0" /> {w}
                  </dd>
                ))}
              </div>
            )}
          </dl>
        )}
      </Section>

      <Section icon={Wrench} title="Maintenance">
        <Row
          title="Restore defaults"
          description="Reset all settings and restore the system cursors to their original defaults."
        >
          <Button
            variant="destructive"
            size="sm"
            className="gap-1.5"
            onClick={() => void handleRestoreDefaults()}
            disabled={busy}
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <RotateCcw className="size-4" />}
            Restore defaults
          </Button>
        </Row>
      </Section>

      {busy && (
        <div className="flex items-center gap-2 text-[12px] text-fg-500">
          <Loader2 className="size-3.5 animate-spin text-accent-400" /> Applying…
        </div>
      )}
    </motion.div>
  );
}
