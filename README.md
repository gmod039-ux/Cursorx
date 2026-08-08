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

## Windows Build

CursorX ships a native Windows installer (`CursorX-Setup.exe`) built entirely
on GitHub's Windows runners — no Windows machine is required on your side.

```text
Your Mac → GitHub → GitHub Actions (windows-latest) → CursorX-Setup.exe
```

### How to build the Windows installer

1. Push your changes to GitHub (`git push`).
2. Open your repository on github.com.
3. Click the **Actions** tab.
4. In the left sidebar, select **Build Windows**.
5. Click **Run workflow** → **Run workflow** again to start a manual build.
6. Wait for the "Build CursorX Windows installer" job to finish (a few minutes).
7. Open the completed run and scroll to the **Artifacts** section.
8. Download the **CursorX-Windows** artifact (a ZIP).
9. Extract the ZIP — it contains `CursorX-Setup.exe`.
10. Copy the `.exe` to a Windows PC and double-click it to install CursorX.

### Automatic builds

The workflow also runs automatically whenever you push to the `main` or
`master` branch — no manual trigger needed. To disable automatic runs, remove
the `push:` block from `.github/workflows/build-windows.yml`.

### How it works

The workflow `.github/workflows/build-windows.yml` runs on `windows-latest`,
installs Rust (MSVC) and Node.js, restores dependencies from the lockfile with
`npm ci`, then runs `npm run tauri build -- --bundles nsis`. The Tauri CLI
compiles the Rust backend, builds the Vite frontend, and packages the app into
a native NSIS installer, which is renamed to `CursorX-Setup.exe` and uploaded
as a workflow artifact.
