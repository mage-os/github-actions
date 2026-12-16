#!/usr/bin/env bash
set -euo pipefail

if command -v sha256sum >/dev/null; then checksum=(sha256sum); else checksum=(shasum -a 256); fi

"${checksum[@]}" app/etc/config.php
find pub/static -print | LC_ALL=C sort
find pub/static -type l -exec sh -c '
  for path do
    printf "%s -> %s\n" "$path" "$(readlink "$path")"
  done
' sh {} + | LC_ALL=C sort
find pub/static -type f -exec "${checksum[@]}" {} + | LC_ALL=C sort
