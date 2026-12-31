#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 2 ]]; then
  echo "用法：sign-release.sh <AppImage 目录> <发布目录>" >&2
  exit 2
fi

version=${CODEX_DESKTOP_VERSION:?缺少 CODEX_DESKTOP_VERSION}
key_id=${GPG_KEY_ID:?缺少 GPG_KEY_ID}
if [[ ! $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "发行版本号无效：$version" >&2
  exit 1
fi

images=("$1"/*.AppImage)
if [[ ${#images[@]} -ne 1 || ! -s ${images[0]} || ${images[0]} != *"_${version}_amd64.AppImage" ]]; then
  echo "必须且只能有一个版本为 $version 的 x86_64 AppImage" >&2
  exit 1
fi

name="codex-desktop-linux-$version-x86_64.AppImage"
mkdir -- "$2"
cp -- "${images[0]}" "$2/$name"
cp -- "$(dirname "$0")/../docs/releases/codex-desktop-linux-release-key.asc" "$2/"

(
  cd -- "$2"
  sha256sum "$name" > SHA256SUMS
  for file in "$name" SHA256SUMS; do
    gpg --armor --batch --detach-sign --local-user "$key_id" \
      --pinentry-mode loopback --passphrase-fd 0 \
      "$file" <<< "${GPG_PASSPHRASE:-}"
  done
)
