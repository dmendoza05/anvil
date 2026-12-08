#!/usr/bin/env bash
# Install Anvil and start it, on macOS or Linux:
#
#   curl -fsSL https://raw.githubusercontent.com/dmendoza05/Anvil/main/install.sh | bash
#
# What it does:
#   1. Checks that Node.js 22.13 or newer is installed.
#   2. Checks that pnpm is installed (it doesn't install it for you).
#   3. Downloads Anvil into ./Anvil (with git if you have it, otherwise as a zip), or
#      updates it if it's already there.
#   4. Installs the dependencies and starts Anvil at http://localhost:5173.
#
# Options, as environment variables (put them before "bash": ... | ANVIL_DIR=~/anvil bash):
#   ANVIL_DIR=path    where to put Anvil (default: ./Anvil)
#   ANVIL_NO_START=1  install only; don't start it

# Everything is inside main, called on the last line, so a download cut off halfway
# runs nothing.
main() {
  set -euo pipefail

  local repo="dmendoza05/Anvil"
  local branch="main"
  local dir="${ANVIL_DIR:-$PWD/Anvil}"
  local min_node="22.13.0"

  if [ -t 1 ]; then
    bold=$'\033[1m' dim=$'\033[2m' red=$'\033[31m' green=$'\033[32m' reset=$'\033[0m'
  else
    bold="" dim="" red="" green="" reset=""
  fi
  step() { printf '\n%s==>%s %s%s%s\n' "$green" "$reset" "$bold" "$1" "$reset"; }
  note() { printf '    %s%s%s\n' "$dim" "$1" "$reset"; }
  fail() { printf '\n%sError:%s %s\n' "$red" "$reset" "$1" >&2; exit 1; }
  has() { command -v "$1" >/dev/null 2>&1; }

  printf '%sInstalling Anvil%s\n' "$bold" "$reset"

  # 1. Node.js -------------------------------------------------------------------------
  step "Checking Node.js"
  local node_help
  case "$(uname -s)" in
    Darwin) node_help="Install it from https://nodejs.org (LTS), or with Homebrew: brew install node" ;;
    *) node_help="Install it from https://nodejs.org (LTS), or with your package manager." ;;
  esac
  has node || fail "Node.js isn't installed. Anvil needs version $min_node or newer.
$node_help
Then run this installer again."
  local node_version
  node_version="$(node -p 'process.versions.node')"
  node -e '
    const [a, b] = [process.argv[1], process.argv[2]].map(v => v.split(".").map(Number));
    for (let i = 0; i < 3; i++) if (a[i] !== b[i]) process.exit(a[i] > b[i] ? 0 : 1);
  ' "$node_version" "$min_node" ||
    fail "Node.js $node_version is too old. Anvil needs $min_node or newer.
$node_help"
  note "Node.js $node_version"

  # 2. pnpm ----------------------------------------------------------------------------
  step "Checking pnpm"
  # If pnpm comes from Corepack, it may download the version Anvil asks for; let it do
  # that without a question nobody can answer (the script arrives on stdin).
  export COREPACK_ENABLE_DOWNLOAD_PROMPT=0
  has pnpm && pnpm --version >/dev/null 2>&1 || fail "pnpm isn't installed. Anvil needs it to install and run.
Install it with one of these, then run this installer again:
  npm install -g pnpm
  corepack enable        (Node.js 24 or older)
More ways: https://pnpm.io/installation"
  note "pnpm $(pnpm --version)"

  # 3. Download Anvil ------------------------------------------------------------------
  if [ -d "$dir/.git" ]; then
    step "Updating Anvil in $dir"
    has git || fail "$dir is a git checkout, but git isn't installed."
    git -C "$dir" pull --ff-only ||
      fail "Couldn't update $dir. If you changed files in it, commit or undo them first."
  elif [ -e "$dir/package.json" ] && grep -q '"name": "anvil"' "$dir/package.json"; then
    step "Anvil is already in $dir"
    note "It was downloaded without git, so it isn't updated. Delete the folder to get the latest (back up data/ first)."
  elif [ -e "$dir" ] && [ -n "$(ls -A "$dir" 2>/dev/null)" ]; then
    fail "$dir already exists and isn't Anvil. Pick another folder: ANVIL_DIR=/some/path"
  elif has git; then
    step "Downloading Anvil into $dir"
    git clone --depth 1 --branch "$branch" "https://github.com/$repo.git" "$dir"
  else
    step "Downloading Anvil into $dir"
    note "git isn't installed, so downloading a zip. Install git to update Anvil later with git pull."
    has curl || fail "Either git or curl is needed to download Anvil."
    mkdir -p "$dir"
    curl -fsSL "https://codeload.github.com/$repo/tar.gz/refs/heads/$branch" | tar -xz -C "$dir" --strip-components 1 ||
      fail "Couldn't download Anvil."
  fi

  # 4. Install and start ---------------------------------------------------------------
  cd "$dir"
  step "Installing dependencies (this takes a minute the first time)"
  pnpm install

  printf '\n%sAnvil is installed in %s%s\n' "$green$bold" "$dir" "$reset"
  note "To start it later: cd \"$dir\" && pnpm dev"

  if [ "${ANVIL_NO_START:-}" = 1 ]; then
    return
  fi
  step "Starting Anvil at http://localhost:5173 (press Ctrl+C to stop)"
  # The script itself arrived on stdin, so give the app the terminal instead.
  if (: </dev/tty) 2>/dev/null; then
    exec pnpm dev --open </dev/tty
  else
    exec pnpm dev
  fi
}

main "$@"
