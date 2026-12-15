#!/usr/bin/env bash
# Run the same `pnpm changeset version` path the Release job uses whenever
# pending changesets exist. Catches changelog formatter failures before merge.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "${root}"

pending="$(find .changeset -maxdepth 1 -type f -name '*.md' ! -name 'README.md' | sort || true)"
if [[ -z "${pending}" ]]; then
  echo "No pending changesets — version step not exercised."
  exit 0
fi

echo "Pending changesets:"
echo "${pending}"

cleanup() {
  # Only undo version outputs. Never `git checkout -- .` (wipes other edits).
  git checkout -q -- .changeset
  git checkout -q -- packages/*/package.json packages/*/CHANGELOG.md 2>/dev/null || true
}
trap cleanup EXIT

pnpm changeset version
echo "changeset version succeeded (formatter included)."
