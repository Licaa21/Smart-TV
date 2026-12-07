#!/bin/bash
# Builds the Tizen package for daily use, on the solid branch only. It is the regular build for Samsung (no oblong icon),
# unsigned, which is what Apps2Samsung signs for the TV. Packages are never committed (*.wgt and out/ are ignored). The
# file is named after Moonfin's package with _Lica_Fork_v<fork version> added:
#   out/Moonfin_Tizen_Regular_v<moonfin version>_Lica_Fork_v<fork version>.wgt
# It is then published as a release of its own (fork-tools/publish-wgt.sh), and the releases are kept.
#   BUMP=patch|minor|major bash fork-tools/build-wgt.sh        (or FORK_VERSION=<x.y.z> to set the version outright)
set -e
cd "$(git rev-parse --show-toplevel)"
[ "$(git branch --show-current)" = "solid" ] || { echo "Packages are only built on the solid branch."; exit 1; }
# The commit the package is built from, so a report can say which build made it. Edits that are not committed would make that a
# lie, so the build stops until they are.
[ -z "$(git status --porcelain --untracked-files=no)" ] || { echo "There are uncommitted changes: commit them first, so the package matches the commit it names."; exit 1; }
export REACT_APP_BUILD_ID="$(git rev-parse --short HEAD)"
# The fork's version of this build, worked out before it is compiled so the app knows it and can watch the fork's releases
# for a newer one (vite.config.js turns FORK_VERSION into process.env.REACT_APP_FORK_VERSION), and so config.xml carries it.
forkversion="$(bash fork-tools/publish-wgt.sh --version)"
[ -z "$forkversion" ] || export FORK_VERSION="$forkversion"
npm run build:tizen:legacy
npm run build:tizen
node scripts/package.mjs tizen --unsigned
moonfin="$(node -p "require('./package.json').version")"
built="out/Moonfin_Tizen_Regular_v${moonfin}.wgt"
[ -f "$built" ] || { echo "The package was not made: $built"; exit 1; }
mv -f "$built" "out/Moonfin_Tizen_Regular_v${moonfin}_Lica_Fork.wgt"
echo "Built out/Moonfin_Tizen_Regular_v${moonfin}_Lica_Fork.wgt (fork version ${forkversion:-none})"
# The package goes on GitHub as a release of its own, named by the fork's version and described by what was committed
# since the last one. A failed upload does not undo the build, the package is still here.
bash fork-tools/publish-wgt.sh || echo "The package was built but not published. Run: bash fork-tools/publish-wgt.sh"
