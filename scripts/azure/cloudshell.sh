#!/usr/bin/env bash
# One-paste bootstrap for Azure Cloud Shell (Bash). Gets the code and Bun, then runs scripts/azure/all.sh.
#   curl -fsSL https://raw.githubusercontent.com/iyiola06/e-trace/<branch>/scripts/azure/cloudshell.sh | ADMIN_EMAIL="you@example.com" bash
# Everything is inside main() so a half-downloaded script never runs.
main() {
  set -euo pipefail
  local BRANCH="${BRANCH:-claude/sweet-galileo-k98dz2}"
  local REPO="${REPO:-https://github.com/iyiola06/e-trace.git}"
  local DIR="${DIR:-$HOME/e-trace}"

  echo "Getting E-TRACE ($BRANCH)…"
  if [ -d "$DIR/.git" ]; then
    git -C "$DIR" fetch -q origin "$BRANCH"
    git -C "$DIR" checkout -q -B "$BRANCH" FETCH_HEAD
  else
    git clone -q -b "$BRANCH" "$REPO" "$DIR"
  fi

  if ! command -v bun >/dev/null 2>&1; then
    if [ ! -x "$HOME/.bun/bin/bun" ]; then echo "Installing Bun…"; curl -fsSL https://bun.sh/install | bash >/dev/null; fi
    export PATH="$HOME/.bun/bin:$PATH"
  fi

  cd "$DIR"
  # stdin is this piped script; give the steps the terminal instead (or nothing), so no prompt can eat it.
  if (exec </dev/tty) 2>/dev/null; then exec bash scripts/azure/all.sh </dev/tty; else exec bash scripts/azure/all.sh </dev/null; fi
}
main "$@"
