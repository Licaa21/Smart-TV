// The fork's own Moonbase, which carries the TMDB routes and the Smart Search tuning this app reads. It has the same id
// as upstream's, so installing upstream's over it would take those away.
export const MOONBASE_MANIFEST_URL = 'https://raw.githubusercontent.com/Licaa21/Plugin/refs/heads/main/manifest.json'
export const MOONBASE_NAME = 'Moonbase'
export const MOONBASE_GUID = '8c5d0e91-4f2a-4b6d-9e3f-1a7c8d9e0f2b'

export const moonbaseGuideUrl = () => 'https://github.com/Licaa21/Plugin'

// The row is only offered where the fork's Moonbase can go, a Jellyfin server, and only when the server said it has no
// Moonbase: the plugin's Ping answered 404 or says it is not installed. A ping that failed any other way (a timeout, a
// refused token, no network) says nothing about the plugin, and a plugin that is installed with its settings sync
// switched off is still installed.
export const shouldOfferMoonbase = (serverType, ping, failure) => {
  if (serverType !== 'jellyfin') return false
  if (failure) return failure.status === 404
  return ping?.installed === false
}

// Staged for the install dialog the wizard's row still lacks (upstream's OK on it does nothing); only shouldOfferMoonbase is used so far.
// Leaving the version out lets Jellyfin pick the newest one the server can run. It answers once the plugin is on disk,
// and the plugin turns on at the next restart.
export const installMoonbase = async (api) => {
  const repos = (await api.getRepositories()) || []
  if (!repos.some((repo) => repo.Url === MOONBASE_MANIFEST_URL && repo.Enabled !== false)) {
    await api.setRepositories([
      ...repos.filter((repo) => repo.Url !== MOONBASE_MANIFEST_URL),
      { Name: MOONBASE_NAME, Url: MOONBASE_MANIFEST_URL, Enabled: true },
    ])
  }
  await api.installPackage(MOONBASE_NAME, { assemblyGuid: MOONBASE_GUID, repositoryUrl: MOONBASE_MANIFEST_URL })
}
