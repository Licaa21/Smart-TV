// What the fork calls itself. A package built by fork-tools carries the fork's own version
// (process.env.REACT_APP_FORK_VERSION, set from FORK_VERSION at build time); anywhere else (the dev
// server, the browser) there is none, and Moonfin's own name and version stand in.
export const FORK_CLIENT_NAME = "Moonfin Lica's Fork"
export const FORK_RELEASES_URL = 'https://api.github.com/repos/Licaa21/Smart-TV/releases'

// The name and version a sign-in gives the server, which is what Jellyfin's devices page lists.
export const clientIdentity = (platformName, moonfinVersion, forkVersion) =>
  forkVersion ? { appName: FORK_CLIENT_NAME, appVersion: forkVersion } : { appName: platformName, appVersion: moonfinVersion }

// A release tag is fork-v<x.y.z>; Moonfin's own are v<x.y.z>.
export const versionOfTag = (tag) => tag.replace(/^(fork-)?v/, '')

// The highest version among the releases that are not drafts or prereleases and carry a package for
// this TV. The first of GitHub's list is not it: GitHub sorts one UTC day's releases by tag as text,
// so fork-v1.9.9 came above fork-v1.10.0 and a set on 1.9.9 was told it was current.
export const newestRelease = (releases, hasPackage, compare) => {
  let newest = null
  for (const release of releases) {
    if (release.draft || release.prerelease || !release.tag_name || !hasPackage(release)) continue
    if (!newest || compare(versionOfTag(newest.tag_name), versionOfTag(release.tag_name)) < 0) newest = release
  }
  return newest
}
