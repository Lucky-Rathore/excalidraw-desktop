# Excalidraw Desktop

A native desktop build of [Excalidraw](https://excalidraw.com), packaged with
[Tauri 2](https://tauri.app). The full Excalidraw canvas runs in a real app
window, and its fonts are bundled locally so the app works completely offline.

> An unofficial community wrapper. Not affiliated with or endorsed by the
> Excalidraw team.

## Download

**Prebuilt installers are available on the
[Releases page](https://github.com/Lucky-Rathore/excalidraw-desktop/releases/latest) —
no Rust or Node toolchain needed.** Download the file for your distribution:

| Format | File | How to install |
| ------ | ---- | -------------- |
| **Portable** (any distro) | [Excalidraw-Desktop-0.1.0-linux-x86_64.AppImage](https://github.com/Lucky-Rathore/excalidraw-desktop/releases/download/v0.1.0/Excalidraw-Desktop-0.1.0-linux-x86_64.AppImage) | `chmod +x Excalidraw-Desktop-*.AppImage` then run it |
| **Debian / Ubuntu** | [Excalidraw-Desktop-0.1.0-linux-amd64.deb](https://github.com/Lucky-Rathore/excalidraw-desktop/releases/download/v0.1.0/Excalidraw-Desktop-0.1.0-linux-amd64.deb) | `sudo apt install ./Excalidraw-Desktop-*.deb` |
| **Fedora / openSUSE** | [Excalidraw-Desktop-0.1.0-linux-x86_64.rpm](https://github.com/Lucky-Rathore/excalidraw-desktop/releases/download/v0.1.0/Excalidraw-Desktop-0.1.0-linux-x86_64.rpm) | `sudo dnf install ./Excalidraw-Desktop-*.rpm` |

Only Linux x86_64 builds are published so far. macOS (`.dmg`) and Windows
(`.msi`) installers can be built from source — see
[Building a release](#building-a-release).

## Why

The Excalidraw web app is excellent, but it lives in a browser tab. This wraps
the official `@excalidraw/excalidraw` React package in a Tauri shell, so you get:

- A standalone app window — no tab, no address bar, no accidental navigation.
- A ~10 MB binary instead of a bundled Chromium, since Tauri uses the OS webview.
- Fully offline operation, including Excalidraw's handwriting fonts.
- Tabs, and real file open/save backed by the native file dialog.

## Keyboard shortcuts

| Shortcut | Action |
| -------- | ------ |
| `Ctrl+S` | Save to the current file |
| `Ctrl+Shift+S` | Save As… |
| `Ctrl+O` | Open a `.excalidraw` file |
| `Ctrl+T` | New tab |
| `Ctrl+W` | Close tab |

## Stack

| Layer    | Choice                                    |
| -------- | ----------------------------------------- |
| Shell    | Tauri 2 (Rust)                            |
| Frontend | React 19 + Vite                           |
| Canvas   | `@excalidraw/excalidraw` 0.18             |

## Prerequisites

- [Node.js](https://nodejs.org) 18 or newer
- [Rust](https://rustup.rs) stable toolchain

On Linux you also need the system webview and GTK development libraries. On
Debian/Ubuntu:

```bash
sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file \
  libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev
```

See the [Tauri prerequisites guide](https://tauri.app/start/prerequisites/) for
macOS, Windows, and other Linux distributions.

## Getting started

```bash
git clone https://github.com/Lucky-Rathore/excalidraw-desktop.git
cd excalidraw-desktop
npm install
npm run tauri dev
```

The first run compiles the Rust dependencies and takes a few minutes. Later runs
start in seconds, and frontend edits hot-reload.

## Building a release

```bash
npm run tauri build
```

Installers are written to `src-tauri/target/release/bundle/` — `.deb` and
`.AppImage` on Linux, `.dmg` on macOS, `.msi` on Windows.

## Project layout

```
src/                     React frontend
  main.jsx               Entry point; sets EXCALIDRAW_ASSET_PATH
  App.jsx                Renders the full-window Excalidraw canvas
src-tauri/               Rust shell
  src/lib.rs             Tauri builder and app entry point
  tauri.conf.json        Window, bundle, and security configuration
  .cargo/config.toml     Pins PKG_CONFIG_PATH (see Troubleshooting)
vite.config.js           Vite config plus the excalidraw-assets plugin
```

### Offline fonts

Excalidraw lazy-loads its fonts at runtime and, when
`window.EXCALIDRAW_ASSET_PATH` is unset, falls back to fetching them from
`esm.sh`. A desktop app should not depend on the network for its own typeface,
so the `excalidraw-assets` plugin in `vite.config.js` serves the fonts shipped
inside the npm package: it proxies them in dev and copies them into `dist/`
during a build. `src/main.jsx` points Excalidraw at that local path.

## Troubleshooting

**`The system library 'cairo' required by crate 'cairo-sys-rs' was not found`**
(or the same for `pango`, `gdk-3.0`, `gdk-pixbuf-2.0`) while the packages are
clearly installed.

This usually means the `pkg-config` first on your `PATH` is not the system one —
a Homebrew-on-Linux install is a common cause, since its default search path
omits `/usr/share/pkgconfig`, where `xproto.pc` and `shared-mime-info.pc` live.
`src-tauri/.cargo/config.toml` pins the full Debian/Ubuntu search path to work
around this. If your distribution puts `.pc` files elsewhere, adjust that file.

## License

Excalidraw itself is MIT licensed by the Excalidraw team. This wrapper is
released under the MIT license as well — see [LICENSE](LICENSE).
