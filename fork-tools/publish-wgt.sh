#!/bin/bash
# Puts the package built on the daily branch (out/) on GitHub as a release of its own. Releases are kept, a build never replaces another:
# each is named by the fork's version and described by what was committed since the last one, with the commit ids.
# The fork's version always has three numbers: 1.0.0 for the first, then BUMP says how far it moves from the last release: patch
# (1.0.1, 1.0.2) for a single change or fixes, minor (1.1.0, 1.2.0) for medium sized changes, major (2.0.0, 3.0.0) for a whole
# batch of 10 to 20 changes. FORK_VERSION=<x.y[.z]> sets it outright (a missing last number is made 0). Run by build-daily-wgt.sh, and on its own to publish a package that is already
# built, for which PREV=<commit or tag> sets where the description starts and BUILT_FROM=<commit> names the commit the
# package was built from (the commit checked out, when not given).
set -e
cd "$(git rev-parse --show-toplevel)"
# gh is installed under the user's AppData and a shell does not always have it on its path
if ! command -v gh >/dev/null 2>&1 && [ -n "$LOCALAPPDATA" ] && [ -x "$(cygpath -u "$LOCALAPPDATA")/GitHubCLI/bin/gh.exe" ]; then
  export PATH="$PATH:$(cygpath -u "$LOCALAPPDATA")/GitHubCLI/bin"
fi
if ! command -v gh >/dev/null 2>&1; then
  [ "${1:-}" = "--version" ] || echo "gh is not installed or not on the path, so nothing was published. The package is here."
  exit 0
fi
REPO="$(git remote get-url origin | sed -E 's#^.*github\.com[:/]##; s#\.git$##')"
# The last version released, the highest of the fork-v tags that are there
tags="$(gh release list --repo "$REPO" --limit 500 --json tagName --jq '.[].tagName')" || { echo "gh could not list the releases (signed out or offline), so no version was worked out and nothing was published." >&2; exit 1; }
last="$(echo "$tags" | grep -E '^fork-v[0-9]+\.[0-9]+(\.[0-9]+)?$' | sed 's/^fork-v//' | sort -V | tail -1 || true)"
if [ -n "${FORK_VERSION:-}" ]; then
  n="$FORK_VERSION"
  while [ "$(echo "$n" | tr -cd . | wc -c)" -lt 2 ]; do n="$n.0"; done
elif [ -z "$last" ]; then
  n="1.0.0"
else
  IFS=. read -r major minor patch <<< "$last"
  case "${BUMP:-}" in
    major) n="$((major + 1)).0.0" ;;
    minor) n="$major.$((minor + 1)).0" ;;
    patch) n="$major.$minor.$((${patch:-0} + 1))" ;;
    *) echo "Say how far the fork's version moves from $last: BUMP=patch, minor or major bash fork-tools/publish-wgt.sh" >&2; exit 1 ;;
  esac
fi
from="$(git rev-parse "${BUILT_FROM:-HEAD}")"

# These stop a release before the build spends its minutes, so --version (which the build asks for first) runs them too.
# The release is made from a commit GitHub has to know, so it has to be pushed (the user says when).
git fetch -q origin 2>/dev/null || true
if [ -z "$(git branch -r --contains "$from" 2>/dev/null)" ]; then
  echo "The commit $(git rev-parse --short "$from") is not on GitHub yet, and a release is made from one that is. Push the branch first (ask the user)." >&2
  exit 1
fi
# The description starts at the last release, or where PREV says
prev="${PREV:-}"
if [ -n "$prev" ] && ! git rev-parse -q --verify "$prev^{commit}" >/dev/null 2>&1; then
  echo "PREV=$prev is not a commit or tag here." >&2; exit 1
fi
if [ -z "$prev" ] && [ -n "$last" ]; then
  git fetch -q origin "refs/tags/fork-v$last:refs/tags/fork-v$last" 2>/dev/null || true
  prev="fork-v$last"
fi
if ! git rev-parse -q --verify "$prev^{commit}" >/dev/null 2>&1; then
  [ -z "$last" ] || { echo "The last release (fork-v$last) could not be found here, so the description would start in the wrong place. Say where it starts: PREV=<commit>" >&2; exit 1; }
  prev="$from~30"
fi
# A last release this branch does not contain (the first release of the SolidTV line follows the Enact line's) would list
# the whole of upstream's history as the changes, so it has to be told where to start.
if [ -z "${PREV:-}" ] && ! git merge-base --is-ancestor "$prev" "$from" 2>/dev/null; then
  echo "The last release ($prev) is not part of this branch, so the description would list everything. Say where it starts: PREV=<commit>" >&2
  exit 1
fi

# --version only says which version the next release is, so the build can stamp it into the app before it compiles
if [ "${1:-}" = "--version" ]; then echo "$n"; exit 0; fi

mkdir -p out
built="$(ls -t out/Moonfin_Tizen_Regular_v*_Lica_Fork*.wgt 2>/dev/null | head -1)"
[ -n "$built" ] || { echo "No package to publish."; exit 1; }
built="$(basename "$built")"
version="$(echo "$built" | sed -E 's/^Moonfin_Tizen_Regular_v([0-9.]+)_Lica_Fork.*$/\1/')"

notes="$(mktemp)"
log="$(mktemp)"
# a commit that only changes CLAUDE.md or the README is not part of what the build changed
git log --no-merges --format='%an%x09%h%x09%s' "$prev..$from" | awk -F'	' '$3 !~ /^(CLAUDE.md|README|config.xml):/' > "$log"
{
  echo "Lica's Fork $n for Moonfin $version, built from commit \`$from\` on $(date '+%Y-%m-%d %H:%M')."
  echo
  echo "What was done since $(git rev-parse --short "$prev") (commit ids in brackets)."
  if awk -F'\t' '$1=="Licaa21"' "$log" | grep -q .; then
    echo
    echo "### The fork"
    awk -F'\t' '$1=="Licaa21" {printf "- %s (`%s`)\n", $3, $2}' "$log"
  fi
  if awk -F'\t' '$1!="Licaa21"' "$log" | grep -q .; then
    echo
    echo "### From upstream Moonfin"
    awk -F'\t' '$1!="Licaa21" {printf "- %s (`%s`)\n", $3, $2}' "$log"
  fi
} > "$notes"

# The file carries the fork's version too, and the one left from the last build goes
versioned="Moonfin_Tizen_Regular_v${version}_Lica_Fork_v${n}.wgt"
for old in out/Moonfin_Tizen_Regular_*_Lica_Fork_v[0-9]*.wgt; do
  [ "$(basename "$old")" = "$built" ] || [ "$(basename "$old")" = "$versioned" ] || rm -f "$old"
done
[ "$built" = "$versioned" ] || mv -f "out/$built" "out/$versioned"

# The in-app update's files (scripts/ota), made by the same build. A TV looks for them under fork-v<version> and ignores a
# manifest of another version, so they go on only when theirs is this release's.
extra=()
for f in out/moonfin-ota-tizen.json out/moonfin-ota-tizen.bin; do if [ -f "$f" ]; then extra+=("$f"); fi; done
if [ "${#extra[@]}" -eq 0 ]; then
  echo "No in-app update files in out/, so TVs cannot update to this release in the app (they need the package)."
elif [ "${#extra[@]}" -ne 2 ]; then
  echo "Only one of the two in-app update files is in out/. Build again." >&2; exit 1
else
  otaversion="$(node -p "JSON.parse(JSON.parse(require('fs').readFileSync('out/moonfin-ota-tizen.json','utf8')).payload).version")"
  [ "$otaversion" = "$n" ] || { echo "The in-app update files are for $otaversion, not $n, so no TV would take them. Build again." >&2; exit 1; }
fi
gh release create "fork-v$n" "out/$versioned" "${extra[@]}" --repo "$REPO" --target "$from" \
  --title "Lica's Fork $n (Moonfin $version)" --notes-file "$notes" --latest
# The TV-Store reads config.xml (packaging/tizen/config.xml) from the repository's main branch every night, so the fork's version
# goes there as one commit on main, in main's own folder, and is pushed. STORE_CONFIG=0 leaves it out (a test release the store
# must not offer). A failure here does not undo the release, it only says what to do by hand.
if [ "${STORE_CONFIG:-1}" != "0" ]; then
  maindir="$(git worktree list --porcelain | awk '/^worktree /{w=substr($0,10)} $0=="branch refs/heads/main"{print w}')"
  cfg="$maindir/packaging/tizen/config.xml"
  if [ -z "$maindir" ] || [ ! -f "$cfg" ]; then
    echo "The main branch has no folder here, so the store's config.xml was not updated: put version \"$n\" in it by hand."
  elif [ -n "$(git -C "$maindir" status --porcelain --untracked-files=no)" ]; then
    echo "main has uncommitted changes, so the store's config.xml was not updated: put version \"$n\" in it by hand."
  else
    sed -i -E '/<widget /s/ version="[^"]*"/ version="'"$n"'"/' "$cfg"
    if git -C "$maindir" diff --quiet -- packaging/tizen/config.xml; then
      echo "The store's config.xml already says $n."
    else
      if git -C "$maindir" -c user.name=Licaa21 -c user.email=184849302+Licaa21@users.noreply.github.com commit -q -m "config.xml: the fork's version $n" -- packaging/tizen/config.xml \
        && git -C "$maindir" push -q origin main; then
        echo "The store's config.xml on main says $n (pushed)."
      else
        echo "The store's config.xml was not committed or pushed: check $maindir."
      fi
    fi
  fi
fi
echo "Published $versioned: https://github.com/$REPO/releases/tag/fork-v$n"
echo "The newest one is always at https://github.com/$REPO/releases/latest"
