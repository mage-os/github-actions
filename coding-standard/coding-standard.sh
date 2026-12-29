#!/usr/bin/env bash
set -euo pipefail

# Runs PHPCS from the module directory.
#
# Environment variables:
#   PHPCS             Absolute path to the phpcs executable, which can be outside the module.
#   FILES             Newline-separated files to check, relative to the module directory.
#                     Empty: checks everything. Set: checks only those files.
#   SEVERITY          Passed to PHPCS as --severity, if set.
#   WARNING_SEVERITY  Passed to PHPCS as --warning-severity, if set.
#   ERROR_SEVERITY    Passed to PHPCS as --error-severity, if set.

FLAGS=()
if [ -n "${SEVERITY:-}" ]; then FLAGS+=(--severity="$SEVERITY"); fi
if [ -n "${WARNING_SEVERITY:-}" ]; then FLAGS+=(--warning-severity="$WARNING_SEVERITY"); fi
if [ -n "${ERROR_SEVERITY:-}" ]; then FLAGS+=(--error-severity="$ERROR_SEVERITY"); fi

# Use the module's own ruleset if it has one; otherwise check with the Magento standard.
if [ ! -f .phpcs.xml ] && [ ! -f phpcs.xml ] && [ ! -f .phpcs.xml.dist ] && [ ! -f phpcs.xml.dist ]; then
  # Quoted: unquoted, bash expands the pattern against the working directory
  # whenever a vendor directory is present.
  FLAGS+=(--standard=Magento2 --ignore='*vendor/*')
fi
TARGETS=(.)

# Keep the given files that exist.
if [ -n "${FILES:-}" ]; then
  LIST=$(mktemp)
  trap 'rm -f "$LIST"' EXIT
  # The names go to PHPCS in a list of absolute paths, never as arguments, so a
  # name with a space or a leading dash stays a file name.
  while IFS= read -r FILE; do
    if [ -f "./$FILE" ]; then printf '%s\n' "$PWD/$FILE"; fi
  done <<< "$FILES" > "$LIST"

  if [ ! -s "$LIST" ]; then
    echo "::notice::None of the given files exist; skipping."
    exit 0
  fi
  TARGETS=(--file-list="$LIST")
fi

"$PHPCS" "${FLAGS[@]}" "${TARGETS[@]}"
