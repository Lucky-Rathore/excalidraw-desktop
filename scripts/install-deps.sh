#!/usr/bin/env bash
# Installs/checks everything needed to build & run Excalidraw Desktop (Tauri 2 + Vite/React)
# on Debian/Ubuntu. Safe to re-run — every step checks before installing.
set -euo pipefail

BOLD="\033[1m"; GREEN="\033[32m"; YELLOW="\033[33m"; RED="\033[31m"; RESET="\033[0m"
ok()   { echo -e "${GREEN}OK${RESET}   $1"; }
miss() { echo -e "${YELLOW}MISS${RESET} $1"; }
info() { echo -e "${BOLD}==>${RESET} $1"; }

if ! command -v apt-get >/dev/null 2>&1; then
  echo -e "${RED}This script targets Debian/Ubuntu (apt-get not found). Install deps manually:${RESET}"
  echo "https://v2.tauri.app/start/prerequisites/"
  exit 1
fi

# ---------------------------------------------------------------------------
# 1. Node.js / npm (needed for the Vite/React frontend and the Tauri CLI)
# ---------------------------------------------------------------------------
info "Checking Node.js / npm"
if command -v node >/dev/null 2>&1 && command -v npm >/dev/null 2>&1; then
  ok "node $(node -v), npm $(npm -v)"
else
  miss "node/npm — installing Node.js LTS via NodeSource"
  curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi

# ---------------------------------------------------------------------------
# 2. Rust toolchain (rustc + cargo — required to build the Tauri backend)
# ---------------------------------------------------------------------------
info "Checking Rust toolchain"
if command -v rustc >/dev/null 2>&1 && command -v cargo >/dev/null 2>&1; then
  ok "rustc $(rustc --version), cargo $(cargo --version)"
else
  miss "rustc/cargo — installing via rustup"
  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
  # shellcheck disable=SC1090
  source "$HOME/.cargo/env"
fi

# ---------------------------------------------------------------------------
# 3. System build tools + Tauri 2 Linux dependencies (WebKitGTK, GTK3, etc.)
#    See: https://v2.tauri.app/start/prerequisites/
# ---------------------------------------------------------------------------
APT_PACKAGES=(
  build-essential
  curl
  wget
  file
  pkg-config
  libssl-dev
  libgtk-3-dev
  libwebkit2gtk-4.1-dev
  libjavascriptcoregtk-4.1-dev
  libsoup-3.0-dev
  libayatana-appindicator3-dev
  librsvg2-dev
  libxdo-dev
)

info "Checking system packages"
MISSING_PACKAGES=()
for pkg in "${APT_PACKAGES[@]}"; do
  if dpkg -s "$pkg" >/dev/null 2>&1; then
    ok "$pkg"
  else
    miss "$pkg"
    MISSING_PACKAGES+=("$pkg")
  fi
done

if [ "${#MISSING_PACKAGES[@]}" -gt 0 ]; then
  info "Installing missing packages: ${MISSING_PACKAGES[*]}"
  sudo apt-get update
  sudo apt-get install -y "${MISSING_PACKAGES[@]}"
else
  ok "All required system packages already installed"
fi

# ---------------------------------------------------------------------------
# 4. Project npm dependencies (includes @tauri-apps/cli used via `npm run tauri`)
# ---------------------------------------------------------------------------
info "Checking project npm dependencies"
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [ -d "$PROJECT_ROOT/node_modules" ]; then
  ok "node_modules present"
else
  miss "node_modules — running npm install"
  (cd "$PROJECT_ROOT" && npm install)
fi

echo
echo -e "${GREEN}${BOLD}All set.${RESET} Run the app with:"
echo "  npm run tauri dev"
