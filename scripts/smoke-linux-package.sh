#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 1 ]]; then
  echo "用法：smoke-linux-package.sh <AppImage 目录>" >&2
  exit 2
fi

images=("$1"/*.AppImage)
if [[ ${#images[@]} -ne 1 || ! -s ${images[0]} ]]; then
  echo "必须且只能有一个 AppImage 产物" >&2
  exit 1
fi

pacman --sync --refresh --noconfirm cage dbus gtk3 webkit2gtk-4.1 xorg-xwayland

# Actions 下载的产物无执行位，在容器里以普通用户运行副本
smoke_home=/tmp/codex-desktop-release-smoke-home
install -d -m 700 -o nobody "$smoke_home" "$smoke_home/runtime"
install -m 755 -- "${images[0]}" "$smoke_home/Codex.AppImage"
timeout 45s runuser --user nobody -- env \
  HOME="$smoke_home" \
  XDG_CACHE_HOME="$smoke_home/.cache" \
  XDG_CONFIG_HOME="$smoke_home/.config" \
  XDG_DATA_HOME="$smoke_home/.local/share" \
  XDG_RUNTIME_DIR="$smoke_home/runtime" \
  dbus-run-session -- env \
  CODEX_DESKTOP_RELEASE_SMOKE=1 \
  GDK_BACKEND=wayland \
  LIBGL_ALWAYS_SOFTWARE=1 \
  WEBKIT_DISABLE_COMPOSITING_MODE=1 \
  WLR_BACKENDS=headless \
  WLR_LIBINPUT_NO_DEVICES=1 \
  WLR_RENDERER=pixman \
  cage -- "$smoke_home/Codex.AppImage" --appimage-extract-and-run
