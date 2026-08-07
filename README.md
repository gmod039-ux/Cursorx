# CursorX

A modern cross-platform cursor manager for **Windows** and **macOS**, built with
Tauri 2 and React.

Import cursor themes, preview every cursor, apply a theme system-wide, restore
defaults in one click, and save named presets — all with automatic backups taken
before every change.

## Features

- **Import packs** from a folder or a ZIP archive — detects `.cur` / `.ani` /
  `.ico` files, parses `install.inf` / `.theme` manifests when present, and
  falls back to smart filename heuristics for slot mapping.
- **Live preview** — inspect every mapped cursor of a pack and hover a field
  rendered with the actual cursor file.
- **Apply & restore** — swap the active system cursor scheme, or restore the OS
  default instantly.
- **Automatic backups** — every mutating operation snapshots the current scheme
  first; roll back at any time.
- **Presets** — save, rename, export, and re-import named cursor scheme
  snapshots.
- **Settings** — light/dark theme, backup retention policy, launch at sign-in
  (macOS LaunchAgent, Windows registry), and a system tray with
  close-to-tray behavior.

## Architecture

```
src-tauri/src/
  domain/     Core models shared with the frontend (pack, preset, settings)
  storage/    JSON repositories + pack import engine (ZIP, manifests, mapping)
  platform/   Windows / macOS provider implementations
  commands/   Tauri command handlers exposing a typed BridgeResult contract
  tray.rs     System tray (show / quit)
  autostart.rs Launch-at-sign-in

src/
  lib/        Typed bridge to the Rust backend
  store/      Zustand state hydration
  features/   Pages (dashboard, packs, preview, import, presets, settings, about)
  components/ UI primitives and app shell
```

### Data layout

All user data lives under the app data directory as readable JSON:

```
<app-data>/
  packs.json          installed packs index
  packs/<id>/         per-pack cursor payloads
  presets.json        saved presets
  settings.json       application settings
  backups/            automatic scheme snapshots (with retention)
```

## Development

```bash
npm install          # frontend dependencies
npm run tauri dev    # launch the desktop app in dev mode
npm run build        # typecheck + build the frontend (Vite)
npm run tauri build  # produce a distributable bundle
```

The Rust backend is in `src-tauri/`; `cargo check` there validates it quickly.

## Platform notes

- **Windows** — full support: reads and applies the system cursor scheme via the
  Windows registry, restores defaults, and renders cursor previews natively.
- **macOS** — applies a "neutral" scheme and surfaces the platform limitation in
  the UI (macOS does not allow third-party apps to replace the system cursor),
  while pack import, preview, presets, backups, and settings remain fully
  functional.
