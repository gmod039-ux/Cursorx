import { convertFileSrc } from "@tauri-apps/api/core";
import { useAppStore } from "@/store";
import { getBackgroundPreset } from "@/lib/themes";

const isTauriRuntime =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

/**
 * The ambient background layer behind the app chrome.
 *
 * Three modes, driven by the active profile's settings:
 * - a custom image (served via the asset protocol), dimmed with a theme-aware
 *   scrim so text stays readable in both brightness modes;
 * - a data-driven preset gradient;
 * - the default theme-aware glow when nothing custom is configured.
 */
export function BackgroundLayer() {
  const backgroundImage = useAppStore((s) => s.settings.backgroundImage);
  const backgroundPreset = useAppStore((s) => s.settings.backgroundPreset);

  if (backgroundImage) {
    const src = isTauriRuntime ? convertFileSrc(backgroundImage) : backgroundImage;
    return (
      <div aria-hidden className="pointer-events-none fixed inset-0 z-0">
        <img src={src} alt="" className="size-full object-cover" />
        <div
          className="absolute inset-0"
          style={{
            background:
              "color-mix(in srgb, var(--color-bg-950) 62%, transparent)",
          }}
        />
      </div>
    );
  }

  const preset = getBackgroundPreset(backgroundPreset ?? "none");
  if (preset.id !== "none") {
    return (
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0"
        style={{ background: preset.css }}
      />
    );
  }

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-0"
      style={{
        background:
          "radial-gradient(60% 50% at 15% 0%, color-mix(in srgb, var(--color-violet-glow) 12%, transparent) 0%, transparent 60%), radial-gradient(50% 40% at 90% 100%, color-mix(in srgb, var(--color-cyan-glow) 8%, transparent) 0%, transparent 60%)",
      }}
    />
  );
}
