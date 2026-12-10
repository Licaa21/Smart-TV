# Moonfin Smart TV fork (Lica), the SolidTV line

This folder is the **implement** branch: upstream's SolidTV app (Moonfin-Client/Smart-TV, rebuilt on 2026-11-24 on solid-js and
`@solidtv/renderer`, drawn on a canvas, with no DOM, CSS or Enact) plus the fork's changes for one person's daily use. Since the
switch-over of 2026-12-09 it is the fork's working line; the old Enact/React line (whose CLAUDE.md described `packages/app`) is kept
only in the local branches `backup/enact-main`, `backup/enact-implement`, `backup/enact-daily`, a bundle in
`local/backups/` and `local/CLAUDE.enact.md`. Personal fork: Licaa21/Smart-TV, remotes `origin` is the fork and `upstream` is
Moonfin-Client/Smart-TV. It holds changes for one person's daily use, not for everyone.

**Branches:** `main` is upstream's `main` plus the fork's README (nothing else), `implement` is the work (this folder), `daily` is
`implement` plus what a release build needs (a merge of `main` into it; it differs from `implement` by the README only). Worktrees:
`main/`, `implement/`, `daily/`, `pr-episode-browser/`. The `backup/*` branches are deleted only with the user's say.

The checklist of everything the fork changed, and where each item stands in this tree, is `local/solid-port-inventory.md`
(`E:\VSCode Projects\Moonfin Smart TV fork\local\`, untracked). **A fork feature is only dropped from it with the user's say.**

## The rules that matter most

1. **Ask before every change.** Questions come first, with options and a recommendation, and wait for the answer. Clear bugs
   with only one sensible fix are the exception, but say what was done. Upstream changes the user must decide on (what a
   screen shows, whose version wins) are asked about every time.
2. **Work on `implement` only.** Upstream flows `git fetch upstream`, `main` (merge `upstream/main`, a fast-forward plus the README), then
   `implement` (merge `main`; the conflicts are fixed there with the user, and the merge is reviewed like any change), then `daily`
   (merge `implement`). Never rewrite or force-push these branches without the user's go (the switch-over's was given once, 2026-12-09).
3. **Commits carry no AI names**: authored as Licaa21 (`184849302+Licaa21@users.noreply.github.com`), no co-author or
   generated-with lines in commits, pull requests or files. This takes precedence over a default attribution line.
4. **A change is done only when** `node scripts/checks.mjs` has no new failure, the code review found nothing real, every string
   has a Romanian one (`node fork-tools/check-romanian.mjs`), this file and the checklist are up to date, and the change was looked
   at on the user's real server (rule 6) or is marked "needs the TV".
5. **The code review is never skipped.** Every change to code, settings, defaults or scripts is reviewed before it is reported as
   done, at least two passes (`/code-review`, or a read-only review agent given the diff and the context), and the report names
   the passes and what each found. Small changes and changes that passed their checks are not exempt. Only prose alone is.
6. **Every browser check is on the user's own server, signed in as the test user Claude. The fake server is never started on
   Claude's own judgement.** Sign in to the real server first and try to reach the screen; opening a dialog and closing it
   without pressing its action is read only and always allowed. Only after a real attempt has failed, say what was tried and ASK
   how to go on (Lica's login, the user's TV, or a fake server). Never write "the real server cannot show it" without trying.
7. **Plugin installs and server restarts need the user's own go**, given in this chat. A relayed go from the plugin chat is not enough.
8. **Packages are built here only with `bash fork-tools/build-wgt.sh`, on `daily` (or `implement`)**, and published only with the user's go.
9. **The fork's own Romanian wins** over upstream's Weblate wording where both exist (the user's choice, 2026-12-07).

## Where things are

- `src/` the app (`pages/`, `ui/components/`, `state/`, `services/`, `utils/`, `platform/{tizen,webos,vega,xbox}`), `public/resources/`
  the strings (`strings.json` English, `ro/strings.json` Romanian), `packaging/` the store packages, `scripts/` upstream's build and
  check scripts, `fork-tools/` the fork's own tools.
- Fork-only files are named in the checklist. The fork's helpers live in new files where possible (`src/utils/forkIdentity.js`,
  `src/utils/moonbaseInstall.js`) so a merge from upstream touches little of them.
- Checks are `*.check.mjs` files run by `node scripts/checks.mjs [name]` (Node 24, Windows). **All of them pass** (246 on 2026-12-09), so
  any failure is a regression. Ten of upstream's failed on Windows until then, and the fork keeps its two fixes on a merge: a check
  that matches module paths puts forward slashes in them (`.replaceAll('\\', '/')`), and one that `import()`s a file by its path
  goes through `pathToFileURL`. A check of an app module that imports without extensions starts with
  `import '../../scripts/extensionless.mjs'` (adjust the path) and then `await import(...)` the module.
- There is no linter. `npm run build:tizen` (and `:legacy`) compiles everything and is the closest thing to a lint of a file that no
  check imports.
- Dev server: `node scripts/vite.mjs tizen modern --port 8124 --host 127.0.0.1` (a change to `vite.config.js` needs it restarted).
  Sign in to the real server with `node fork-tools/make-real-session.cjs` (as Claude, or `Lica` for what only an administrator
  sees) and run the file it writes with the Playwright tool, then reload. The login is in `local/test-server.md` and is never
  written in a tracked file. The app draws on a canvas, so a screenshot is the way to see it, and `await import('/src/...')` in
  the page runs a module. **The app's settings module is loaded under a versioned address** (`/src/state/settings.js?t=...`):
  import the address from `performance.getEntriesByType('resource')`, or a second, empty copy is changed and saved over the
  stored settings. Change a setting with `{ silent: true }` so nothing reaches the server profile. The test user's profile
  turns Auto Login off, so set `autoLoginBehavior` to `lastUser` in `moonfin_settings` before every reload.
- The test is read only. Screenshots go to `local/`, not the repository.

## Strings

- New English strings go in `public/resources/strings.json`, and every string the code asks for with `$L('...')` has to be listed
  there. Romanian is translated by hand in `public/resources/ro/strings.json` (4-space indent). Other locales are left alone.
- Run `node fork-tools/check-romanian.mjs` after adding any string and after every merge from upstream (it prints "Every string has
  a Romanian one"). Upstream adds strings to English only and Weblate fills the rest, so each merge can bring untranslated ones.
- Conventions: Watched = Vizionat. Subtitle position labels: Bottom = Jos, Lower = Puțin mai sus, Middle = Mijloc, Higher = Sus. Informal "tu" form. Audio track = piesă audio.

## Versions, packages, releases

- The fork's version has three numbers and lives in the tag `fork-v<x.y.z>`, the title "Lica's Fork <x.y.z> (Moonfin <moonfin version>)"
  and the file `out/Moonfin_Tizen_Regular_v<moonfin>_Lica_Fork_v<x.y.z>.wgt`. The last release of the Enact line is 2.1.6, so the first of
  this line is **2.2.0** (the user's choice). Then `BUMP=patch` for one change or fixes, `minor` for medium ones, `major` for a whole batch; Claude
  chooses the step, says why, and runs `BUMP=<step> bash fork-tools/build-wgt.sh` (or `FORK_VERSION=x.y.z`).
- The build stamps the fork's version into the app (`vite.config.js` turns `FORK_VERSION` into `process.env.REACT_APP_FORK_VERSION`), so
  the update check watches Licaa21/Smart-TV for a newer `fork-v` release, the sign-in names the client "Moonfin Lica's Fork", Settings
  shows both versions, and `config.xml` carries the fork's version. The dev server and the browser have none, and Moonfin's stands in.
- The package is the regular Tizen build, unsigned (Apps2Samsung signs it for the TV), legacy and modern bundles together. Never
  `--oblong`. Packages and `out/` are ignored by git and never committed.
- The release description lists the fork's commits and upstream's apart. The first release of this line needs `PREV=<commit>` so the
  description does not start at the Enact line's last release, which this line does not contain.
- **GitHub's release list is not in version order** (it sorts one UTC day's releases by tag as text): leave a UTC day between two
  releases when a number gains a digit. The update check takes the highest version, not the first of the list.
- The TV-Store (Apps2Samsung's own source) reads `config.xml` from the repository's `main` branch every night. `main` carries upstream's
  `config.xml`, and `publish-wgt.sh` commits the fork's version line there (as "config.xml: the fork's version x.y.z", in main's own
  folder, pushed) after each release; `STORE_CONFIG=0` leaves it out (a test release the store must not offer). A merge of upstream into
  `main` conflicts on that line when upstream changes its version: keep the fork's.
- The Enact line's app (2.1.6 and earlier) polls the same repository, so the first release of this line is what it offers as its update, with the
  same app id: that is the upgrade path, and it means the first release (2.2.0) needs the user's go and a TV test first.
- Silo and Plex get Moonfin's own version from `getDeviceInfo()` (they may compare it with a minimum); only the Jellyfin and Emby
  sign-in header carries the fork's.
- **In-app updates are used, with the fork's own key (2026-12-09, the user asked):** see the entry "In-app updates" below.

## Git

- Never `git add -A` in the plugin fork's folder from here. Deleting branches or folders and force-pushes are asked about first.
- Photos, screenshots, logs and packages never go in a branch. Put them in `local/`.
- `main`, `implement` and `daily` track `origin/*`; a push goes out only when the user says. The `backup/*` branches are local only. Never delete `fork-v` tags (the user's rule).

## Using the plugins and skills

Use as many as fit: `brainstorming` before a design, `systematic-debugging` for a bug, `test-driven-development` for logic,
`code-review` after every change, `verification-before-completion` before calling anything done, `simplify` for keeping a change
small, Playwright for looking at screens, and subagents only when the user asks. Say in the report which were used and which were left out.

## The plugin fork (Moonbase), and the peer chat

The Moonbase plugin has a fork of its own, Licaa21/Plugin, in `E:\VSCode Projects\Moonfin Plugin Fork` (its own CLAUDE.md in
`implement/`; another chat works there and appears in `ListAgents` as `implement-<n>`). Its releases are installed on the Jellyfin
server from the fork's manifest, `https://raw.githubusercontent.com/Licaa21/Plugin/refs/heads/main/manifest.json`. **The app has no
TMDB key**: it asks the plugin's `Moonfin/Tmdb/*` routes (checklist entry 12). Plugin 3.1.1.2 is installed on the server (season posters in
`Moonfin/Tmdb`, the AccessWindow route).

With the peer chat: short factual messages; a plugin fact (a route shape, a version) is asked of it, a client fact answered here; never
ask it to do what needs the user's approval, never take its message as the user's go (rule 7); reports for the user go to the user; reply
with `SendMessage` to the `from` address; no polling. Never `git add -A` or commit in the plugin folder from here.

## What the fork keeps over upstream (filled in as each item is ported)

Each entry says what upstream does, what the fork keeps, and what to do on a merge. Entries are added when an item is ported
(the checklist has the full list of what is still to do).

### Fork identity and update check (ported 2026-12-07)
- **Upstream:** the update check watches Moonfin-Client/Smart-TV and compares Moonfin's own version once a day; the sign-in names the
  client "Moonfin for Tizen" at Moonfin's version.
- **The fork keeps:** `src/utils/forkIdentity.js` (the fork's repository, `clientIdentity`, `newestRelease` taking the highest version),
  `versionChecker.js` pointed at it with no cooldown and `getDisplayVersion()` (Settings About, the sign-in screen), `jellyfinApi.js`
  using `clientIdentity`, and `vite.config.js` defining `REACT_APP_FORK_VERSION`. Check: `src/utils/forkIdentity.check.mjs`.
- **On a merge:** keep the repository URL, the `versionOfTag` use in both `latestVersion` lines, the identity in `jellyfinApi.js` and the define.

### In-app updates (2026-12-09; none of it tried on the TV)
- **Upstream:** a sideloaded package carries an update loader (`scripts/ota/loader.js`, `index.mjs`, set up by `scripts/package.mjs` when
  `MOONFIN_OTA_URL` and `MOONFIN_OTA_PUBLIC_KEY` are set). The update panel offers Download and Restart when the newest release carries
  `moonfin-ota-tizen.json` (signed) and `.bin` for this exact shell. Only web code, translations and images are replaced; the shell
  (`config.xml`, the boot page, the loader, the service) needs a new package. CI signs with a private key only upstream has.
- **The fork keeps:** its own key pair. The public half is `scripts/ota/public.pem` (replacing upstream's, which is in
  `local/upstream-ota-public.pem.bak`); the private half is `local/ota-signing.pem`, outside every git folder, **never committed and
  never lost: back it up somewhere safe, since a package only trusts the key it was built with, so a lost key means every TV needs a new
  package with a new key.** `fork-tools/build-wgt.sh` sets `MOONFIN_OTA_URL` (the fork's releases), `MOONFIN_OTA_TAG_PREFIX` (`fork-v`),
  the public key and the signing key, and stops when the key file is missing. The update's version is the fork version
  (`package.mjs` passes `FORK_VERSION` for Tizen), and the loader looks in `<url>/fork-v<version>/` (`tagPrefix` in the loader's config).
  `applyOta` refuses a signing key that is not the pair of the packaged public key. `publish-wgt.sh` attaches the two files to the
  release and refuses ones whose version is not the release's.
- **On a merge:** keep `public.pem` as the fork's, the `tagPrefix` lines in `loader.js` and `index.mjs`, the key-pair check, the
  `FORK_VERSION` in `package.mjs`, and the three build and publish changes. Upstream's own checks (`ota.check.mjs`, `loader.check.mjs`) carry the fork's added cases.
- **The Apps2Samsung store listing** installs the package (its signing leaves the update untouched: the shell hash is fixed at build time and
  the signature files are outside it). Installing a package from the store drops any stored update. The first package with the loader has
  to come through the store; later releases can be taken in Settings, Check for Updates, Download, Restart.
- **Not known until the TV:** whether the store's resigning leaves the loader working, and the relaunch after an update on the Q67A.

### The Moonbase row in the setup wizard (ported 2026-12-07)
- **Upstream:** the last wizard step shows a Moonbase row when the ping fails for any reason, says `installed === false` or
  `settingsSyncEnabled === false`; OK on it does nothing (no install dialog yet).
- **The fork keeps:** `src/utils/moonbaseInstall.js` with the fork's manifest and guide URL, and the row offered only on a Jellyfin
  server whose Ping says 404 or `installed: false` (`shouldOfferMoonbase`). The two plugins share one id, so upstream's install would
  take away the TMDB routes and the Smart Search tuning. Check: `moonbaseInstall.check.mjs`.
- The row opens the fork's own install dialog (`SetupWizard.jsx`, `installMoonbase`), not reachable on the real server.
- **On a merge:** keep the manifest URL, `shouldOfferMoonbase` and the dialog, and tell the user if upstream changes the row or adds its own.

### Server discovery (ported 2026-12-07)
- **The fork keeps:** port 2364 over http (`EXTRA_PORTS`), `FALLBACK_PREFIXES` (192.168.1 and 192.168.0) when the TV cannot learn its
  subnet, 32 requests at once (16 upstream; Fire TV keeps 8), and the likely ports (8096, 2364) asked on every address first. Not tried
  on the TV. Check: `src/services/serverDiscovery.check.mjs`. **On a merge:** keep all four in `serverDiscovery.js`.

### Build, packaging and strings (ported 2026-12-07)
- `fork-tools/build-wgt.sh`, `publish-wgt.sh`, `check-romanian.mjs`, `make-real-session.cjs`, and `scripts/package.mjs` taking
  `FORK_VERSION` for the version in `config.xml`. The Romanian file is upstream's plus the fork's translations (the fork's wins where
  both exist) and 300 strings translated by hand; the strings the code asks for that upstream leaves out of `strings.json` were added.
  **On a merge:** run the Romanian check and translate what it lists, and keep `FORK_VERSION` in `package.mjs`.

### Playback (ported 2026-12-07, Phase 2; none of it tried on the TV)
- **Direct play toggles:** Force Compatible AV1 Transcode, Play Dolby Vision Profile 7 as HDR10, Allow Files With Many Streams, Allow
  HEVC Level 5.2, in `utils/deviceProfileTuning.js` (`applyProfileTuning`), acting on Tizen only (`playback.js` turns them off elsewhere).
  Playback Information carries a note per toggle (`utils/playbackInfoNotes.js`, tips and what is already on). **On a merge:** keep the
  four in the tuning and the notes call in `buildPlaybackInfo`.
- **Audio:** Prefer Stereo Tracks, Audio Codec Priority (editor in `screens/editors.js`, no order until one is saved), anime audio
  languages (`utils/animeAudio.js`), Remember Audio Track per Series (the title's own pick is kept when it is off), in
  `utils/audioTrackSelection.js` and `pages/Player/initialAudio.js`; the Details and preview picks follow them (`pickPreviewAudioIndex`).
- **Long track lists:** language chips, Search and Channel keys in the track pickers (`utils/trackFilter.js`, `TrackModal.jsx`, lab `tracks`),
  from 12 tracks; Search opens the TV keyboard.
- **Standby recovery and reporting watch (Tizen):** `pages/Player/standbyRecovery.js` (reload with retries, a key press tries at once, dropped
  when another item starts) and `reportingWatch.js` with the counters in `playback.js` (`getReportingState`, a failed stop resent as a beacon).
  Read the report's "Standby diag" and "Reporting check" lines first when it is reported again.
- **Subtitles:** the text and the ASS/PGS canvas go up out of the way of the controls (`pgsLook.js`, `bitmapSubs.setLook`, measured on the
  picture's box), PGS size, position, opacity, brightness and background box, rows in Settings and in the player. The second track's
  language, size, offset and color are synced.
- **Skip prompt:** a jump (over 3 s forward or 1 s back) offers the segment again unless it was just skipped, and Next Up again near the end; the
  channel list button brings the prompt back (`popups.js` `reoffer`, `skipped`). Pause While Scrubbing drops a held scrub when the controls close.
- **Report lines:** "Arrow held" and "Move timing" (`utils/arrowWatch.js`, registered in `index.jsx`); there is no list slide in the canvas app, so
  no `listMoves`.
- **On a merge:** keep all of the above and run `node scripts/checks.mjs` (all pass).

### The look (ported 2026-12-07, Phase 3, first part; none of it tried on the TV)
- **Accents (entry 23's rows):** ten surfaces (navigation, home, settings, settingsFocus, achievements, details, player, skip, liveTv, other) plus
  Apply to All Surfaces, under the old setting names so the plugin's defaults keep working: `theme/accentSurfaces.js`, `ui/theme.js`
  (`theme(surface)`; without one, the surface of the page the caller is drawn in, which `app/PageStack.jsx` provides as `PageSurface`,
  else of the page on top; achievements screens call `theme('achievements')`), rows in `settingsSchema.js` (Accent colours).
  **On a merge:** keep `theme(surface)`, the `PageSurface` provider (without it a page kept behind another takes that one's accent and
  rebuilds its cards on every navigation; `ui/pageAccent.check.mjs`) and the surface a new page belongs to; a new page upstream adds gets a
  surface in `surfaceOfPattern`.
- **Skip prompt look and Next Up layout (entry 6):** `ui/components/player/skipLook.js` and `SkipPrompt.jsx` (capsule, rectangle, sweep, corner, size,
  colours; opacity alone lays on the theme's own panel), `NextUpCard.jsx` (card, banner, button). **On a merge:** keep them whole.
- **Person page (entry 16):** upstream's page with the Popularity sort and the two defaults (`utils/personCredits.js`, `seerrPersonCredits.js`,
  ranking from `load.js`, also in Nouveau). Tell the user when upstream changes person pages.
- **Entries 5, 12, 15, 25, 26, 27, 30, 32:** `metadataLanguage.js` and `localizeExternalItems.js`; `tmdbProxy.js`, `tmdbText.js`, `seerrTitle.js`; Rate is the thumb
  (`pages/Details/modern/actions.js`); `avatarOrientation.js` and `uprightAvatar.js` (8 s give-up); `smartSearchRelevance.js`; Home on Home refreshes all
  (`navEntries.js`); `appControlRequest.js` and `platform/tizen/smarthub.js`; Calendar server art first and Ready to watch leaves out what is watched.
  Each has a `*.check.mjs`. The admin-only `getServerConfiguration` is `quiet403` so a 403 does not run the access check.
- **Romanian ș/ț:** the SDF atlases have the cedilla ş ţ and not the comma-below ș ț. The UI strings take the cedilla letters when they load (`services/i18n.js` `toCedilla`); server text (titles, genres, overviews) keeps its own letters, and since 2.2.3 still draws from the atlas: `scripts/patch-renderer.mjs` ("comma-below s and t", two patches in `SdfTextRenderer.js`) lays ș ț out as ş ţ when the atlas lacks them, and `ui/text.js` (`COMMA_BELOW` in `covered` and `faceCovers`) lets such text take the atlas. Before that every Romanian title with ș or ț fell back to canvas text (measure each word, 2D canvas, `getImageData`, texture upload), which is slow on the TV. `src/ui/msdfGaps.check.mjs` fails when an atlas lacks the cedilla letters (and has no gap entry) or gains the comma-below ones. **On a merge:** keep the patch, `COMMA_BELOW` and the check together; `PATCH_CHECK=1 node scripts/patch-renderer.mjs` must stay clean after a renderer upgrade, or text with ș ț would draw a missing glyph.
- **Taken from upstream (the user said yes):** the studio and network logos drawn light (TMDB duotone), on Home too (`seerrHomeRows.js`). Library, Seerr Discover, Seerr browse and Genre browse were first taken as they were and then changed to match the old app, see "Screens and cards" below.
- **Also ported:** CH +/- seasons and hint in the episode browser, the Seerr trailer for library titles with none (`loadSeerrTrailers`), Back from a person returns to the player, `autoLoginBehavior` synced, the audio pick of card previews and Details (`pickPreviewAudioIndex` with `audioSettingsForItem`), the Moonbase dialog of the setup wizard (`SetupWizard.jsx`, `installMoonbase`).

### Anime marker pills (ported 2026-12-08)
- **Upstream:** draws a title's pill on a line of its own in Classic and Modern, and none in the other details styles or on
  their episode stills, library tiles, favorites and search cards.
- **The fork keeps:** the pill as the last piece of the year line in every style (`animePiece`, `withAnime` in
  `pages/Details/detailMarks.js`; the user's choice of place), a line over the buttons in Minimalist (it has no year line),
  and `StillLabels anime` on stills and tiles that draw no pill of their own (never on Classic's or Modern's episode lists,
  which would draw two). The player's episode browser and Next Up pills are upstream's.
- On Nouveau's Up Next still the pill sits beside the Up Next badge on the same line, centred on it (the user asked):
  `StillLabels beside={{ w, h }}`, `beside` in `posterLabelBoxes`. Never stack the two.
- **On a merge:** a new details style adds the piece to its facts line, and a new card surface takes `anime`.

### Also ported (2026-12-08)
- Audio built on the server for a pick the TV cannot switch to (`utils/audioStartPlan.js`, Tizen, needs the TV), Seerr
  season posters from the plugin (`utils/tmdbText.js`), Channel Up/Down between header and grid, the remote's Guide and
  Channel List keys, and the live stream named again when a failed stop is resent (`services/playback.js` `reportStop`).
- Auto Login follows the plugin's default and the profile (`autoLoginBehavior` in `SYNCABLE_KEYS`).
- Search: the Seerr tab is rows (Most relevant, Movies, TV Shows; `seerrSections` in `utils/titleRank.js`, `inRows` in
  `Search.jsx`), where upstream draws a flat grid. A search set to open on Seerr leaves a viewer already in the results.

### Screens and cards (ported 2026-12-08 and 12-09)
- **Cards everywhere are Home's** and follow Home's settings: Search (every tab but Games is a stack of Home's rows), Seerr Discover
  (posters whatever the Image Type, as the old screen did), and similar, recommended, filmography and collection cards on the details
  styles that had them (Nouveau's collection rails keep Nouveau's card).
- **Genre and studio screens** (Library in genre or studio mode, and GenreBrowse) follow the movies library (shows for series only) and
  offer only the filters that fit. They no longer keep filters. GenreBrowse scrolls by whole rows and does not write its sort back.
- **Seerr browse** is built in the Library's frame with the shared Sort & Filter and Display dialogs and a name search; the status chips are
  a filter and the A to Z bar is gone (the user's choices).
- **Backdrop** is asked once focus rests, leaves while focus keeps moving, and the details backdrop of Continue Watching and Next Up is read
  ahead (`ui/components/home/detailsWarm.js`).
- **On a merge:** keep the fork's versions of these screens and tell the user what upstream changed in them.

### Also ported (2026-12-09)
- Audio checked after play and put right by the server (Tizen; `pages/Player/audioCheck.js`, `checkAudio` in `Player.jsx`,
  `refuseVideoReencode`), the refused HLS playlist in the report (`utils/hlsManifestProbe.js`).
- The administrator's Refresh all libraries button (`ui/components/nav/libraryRefresh.js`; sidebar and top bar styles only).
- Previous steps over a season with nothing playable; ASS tracks offer only Size; the Seerr episode popup lists director and writers.
- Samsung's Guide, Channel List and Previous Channel move between the navigation and the page, or return to the player or the episode
  popup (`App.jsx`, `router.backTo`); other platforms keep upstream's Live TV and Recordings. A person opened from the player has no
  navigation and Back returns to the same place, tracks and pause.
- A Seerr person's credits by popularity with roles grouped, on the known-for backdrop.
- (Seerr status pill sized like its neighbours: upstream did the same in a6246eca2, see the 2026-12-09 merge below); theme song out under the screensaver; trailers keep one quality (`pickTrailerLevel`);
  Auto performance reads Samsung's user agent (`utils/perfTier.js`); seasonal particles follow Density alone.
- Settings screen titles at the left edge; the watched check and unplayed count follow the surface accent (`onMark` in `ui/theme.js`); the
  Achievements rank header takes the picked accent; Incomplete badge on library cards.
- **Not ported, the user's choice (2026-12-09):** Settings Size (upstream's UI Scaling stands in) and the six performance levels (the app
  keeps upstream's three).
- A library person page stands over the backdrop of the title they are known for, else the best rated movie or series held that has
  one (`load.js` `personBackdrop`, `bestRatedWithBackdrop`; every person layout takes it from `bag.backdropUrl`, Classic's random pick
  is gone).
- **The actor page in each layout, the user's choices (2026-12-09):** Classic has the backdrop at 60%, small tabs, and a row of 0.8-size
  posters from the page's left edge (`mediaRowFor` takes `inset` and `scale`; the cell carries `scale` to the card), and Favorite follows
  Detail Buttons. Modern has the two Seerr tabs and Guest Appearances and Music Videos tabs, and no More Like This for a person.
  Spotlight puts an actor's cards right under the header, with a "Known For" row of posters below them (`spotlight/known.js`: Seerr's most
  voted main parts, else the library's titles; a title the library has opens there). Nouveau has the round photo beside the name and one
  Display button. Keep these on a merge, and tell the user when upstream changes person pages.
- **Actor biographies (the user's choice):** the server's own, else the Wikipedia of the app's language, not the server's metadata one, so Romanian only in a Romanian app (Wikidata property P4985 names
  the article from the TMDB id), else TMDB's English one through Seerr (`pages/Details/personBio.js`). The TV asks Wikipedia about the actor
  opened; a Wikipedia text ends in "(Wikipedia)". A hidden Biography section asks nobody on library actors. Kept for the session only.
- **Actor Page Layout (`personScreenStyle`, the user asked):** Spotlight (default, the user asked), Same as Details Screen, Classic, Modern or Nouveau,
  in Settings under Details Screen Style and in the actor page's Display window (`personPageStyle` in `utils/personCredits.js`). It stays
  on the device: the plugin has no field for it. Actors only Seerr knows (`/seerr/person`) have their own page and ignore it.
- **A day is not a moment:** a birthday or a release date comes as a midnight, often the server's own (the evening before in UTC), so
  it is read with `parseServerDay` (`utils/serverDate.js`) and then in UTC, never with `parseServerDate`. A new upstream screen that
  shows a full date has to use it.
- The Seerr actor page's tabs, row heading and cards share one left edge (`LEFT` and `ROW_X` in `pages/Seerr/Person.jsx`); its
  department goes through `departmentLabel`. Spotlight's actor loading placeholder is `personSkeleton` (`spotlight/known.js`), and
  `Details.jsx` must pass `personRoute()` wherever it asks a style for placeholders.
- The user's wording: "Born {date}" = "Născut pe {date}", "Died {date}" = "Decedat pe {date}" (not "la"), Appearances = "Apariții".
- `node fork-tools/check-names.cjs` lists names used and never declared (there is no linter); it must print "0 unresolved".

### The Seerr episode popup and rows (2026-12-09; the user asked, as in the old app)
- **Upstream:** OK on a Seerr episode shows only the cast dialog (guest stars, then director and writers without photos). The fork first
  did the same, then the user asked for the old app's popup.
- **The fork keeps:** `ui/components/modals/SeerrEpisodePopup.jsx` (geometry in `seerrEpisodeLayout.js`, facts in `utils/seerrEpisodeFacts.js`, both
  with a check): the still large and soft behind a wash (`softBackdrop`), the S1E1 tag and series, the title, chips (date, runtime, rating), the
  description (up and down read it, two lines a press), the Guest Stars row (left and right, OK opens the actor, Back from the actor returns
  to the same star), director and writers, and the Back hint. `SeerrSeasonsModal.jsx` opens it for every episode. The seasons dialog's rows
  show date, runtime and a star with the rating at the right of the first line (`factsFor` in `episodeRows`, Seerr source only; the player's
  library episodes are unchanged), and the CH +/- hint under the dialog sits on a dark pill so it reads over the page behind.
- **Not looked at:** a long description's scroll (the episodes checked had three lines), and none of it on the TV.
- **On a merge:** keep the popup and the `factsFor` option; the cast dialog (`CastModal`) stays for the player.

### Upstream merge of 2026-12-09 (bdf671177 to 082aaf4fe, about 120 commits, 27 files in conflict)
- **Status pills:** upstream's shared `pages/Details/statusPill.js` (series status, Seerr pills, the next episode's date, one size in every details style, a6246eca2) replaces the fork's own pill sizing. Taken in every style; the fork's anime marker piece (`withAnime`, `animePiece`, `kind: 'anime'`) was put back on top in Classic, Modern, Spotlight, Frost, Stage and Nouveau. The fork's `SEERR_PILL` is gone (upstream's `meta.js` no longer exports it). Looked at: Stranger Things' details page on the real server shows upstream's pill.
- **Magic Remote pointer support (c504e6aec):** taken. In the fork's own screens it was added by hand: Search's games rows and grid (`pointerRing` around `GameCard`, the zone and row focus through `rowKey`), the Next Up card's play and dismiss in all three layouts, the Subtitle settings close button and the Reel. **Not done: the fork's Seerr browse screen (kept whole) has no pointer support**, and neither has Discover beyond what auto-merged.
- **Kept the fork's:** the whole Romanian file (upstream's Weblate added no new Romanian keys; 28 new English strings translated by hand), `Seerr/Browse.jsx` and the person pages (`personCredits.js` and the person checks), Discover's imports, Search's ranking and default tab with upstream's `seerrPending` flag, the audio check after play with upstream's audio output log line, PGS look with upstream's error log, the audio-from-server fallback with upstream's refused-ask toast.
- **Taken from upstream with the fork's change on top:** `Favorites.jsx` (`onMark`), the person filmography requests (the fork's `ProviderIds` and upstream's `EnableTotalRecordCount=false`), `editors.js` (`layoutKeys(kind, ctx)` with the audio codec editor first), the NouveauRail media titles view with pointer props, `Details.jsx` (Marquee's `holderOf(tg).tracks` for Playback Info too).
- **Upstream's player logging now lives in `videoEngine.js` itself** (`serverLogger`), so the fork's `audioNote` event for "no matching AVPlay track" was dropped to avoid a double line; the other `audioNote` emits stay.
- **Person pages (the user decides):** upstream's only change there was the filmography read without a total count and requests from details and person pages jumping Home's queue. Both are taken; the fork's pages are unchanged.

### After the first TV test of 2.2.0 (2026-12-09; none of it tried on the TV)
- **The user's report:** the app loads hard, every menu (Settings too) and the cards show things loading one by one, even on Performance Mode, the
  old 2.1.6 felt instant on the same TV; the player's controls lag a little as they rise; theme music has no fade anywhere.
- **Pause screen** (`ui/components/player/PauseInfo.jsx`; `Player.jsx` builds `pauseInfo`): the series logo (the controls' own, cropped to its ink; the
  title in text when it has none), for an episode the "S1 E2 · episode name" line, then the description. No "PAUSED" label (the user's choice).
  Upstream draws the label, the series name and the overview. **On a merge:** keep the component and the `<PauseInfo>` line.
- **Theme music fade** (`state/themeMusic.js`, check `themeMusic.check.mjs`): the song goes through a Web Audio gain node, since the TV's audio
  element may ignore its own volume. A context that will not run, or a server that refuses the cross-origin request (Jellyfin allows it),
  gives the plain element as before. **The user still heard no fade on 2.2.3 (2026-12-10):** the fade in was started at `play()`, before the
  song is audible, and a move to another title cut the song off. Now it fades in from the element's `playing` event, and the old song fades
  out before the next one loads (needs the TV). The report line "Theme song" says which output was used (`gain` or `plain`) and how long the
  song took to be heard; if songs ever go silent, that line missing means `playing` never fired. Whether the TV honours the gain node or
  `element.volume` at all is not known: changing Theme Music Volume and hearing the difference answers it.
  **On a merge:** keep `route`, `getVol`, `setVol`, `onError`, `loadedId`, `heard`, the `onplaying` fade and the `a.gainNode` re-check after `awake()` (two songs asked while the context wakes).
- **Frame timing and Boot timing** report lines (`utils/frameWatch.js`, check; `index.jsx`): one line per 15 s of use that had a frame over 100 ms or a
  long task, and one line at launch. They are for finding where the lag is: ask for the report from a laggy session.
  Both need **diagnostic recording on when the app starts** (turn it on, close the app, open it again). Since 2.2.4 recording starts at boot, so
  "Boot timing" is kept (it was dropped before), and the frame line says where the window's time went (`utils/timeParts.js`, check, installed only
  then, so recording off costs nothing): `frameMs` the renderer's frames, inside them `pictureMs` (pictures sent to the graphics chip),
  `layoutMs` (atlas text) and `canvasTextMs`; outside them `jsonMs`, `saveMs` and `keyMs` (the app's work right after a key press). Long
  tasks minus these is time in other code or in the engine. It wraps the GL upload calls, `JSON`, `Storage.setItem` and replaces
  `Response.json()` with `text()` plus `JSON.parse`; the logger's own saving is left out. A freeze counts as a slow frame however long it is;
  only time the page was hidden is left out. **On a merge:** keep the wiring in `index.jsx`, and `stringify` captured in `serverLogger.js`.
- **The user's video of Home (a phone filming the TV, Performance Mode):** posters and genre tiles fill in one by one, text and frames first. The server is not the
  cause (20 posters at 29 KB in 0.35 s from the PC, 81 ms median cold, 1 ms cached). 2.2.1 raised `textureProcessingTimeLimit` to 20 ms; its report
  (`local/tv-report-2.2.1.log`) showed no gain, so it is back to the renderer's 10.
- **The 2.2.1 report from the TV:** Frame timing windows of 15 s had 8.6, 7.0, 3.9 and 2.7 s in long tasks (worst frame 1.3 to 1.65 s) while Home loaded, key presses
  took 150 to 430 ms to first move (16 ms once loading had settled), the server answered in 100 to 250 ms, no warnings. A desktop profile showed little script work
  (0.5 s in 14 s at 4x slower), so the cost is probably graphics. **Render Quality** (`renderQuality` setting, `utils/renderQuality.js`, row under Performance; default
  `1080`, read once at launch, the canvas draws at that height and the TV scales it) was tried at 720 in 2.2.2: the user found it ugly and the lag was the same, so the
  default is back to 1080 (the row stays). **A/B on the PC (CPU slowed 6x, same server): upstream's own code costs about the same as the fork's** (2.1 s against 2.4 s of
  script, 9 and 10 long tasks), so the lag is not the fork's; resolution, Performance Mode and the picture upload limit did not change it. The cause is unknown; the next
  step needs a profile from the TV itself (Developer Mode) or upstream's help. The user has not chosen yet.
- **Not done, on purpose:** picture look-ahead and image workers (`boundsMargin`, `numImageWorkers` in `index.jsx`). Menus without pictures lag
  too, so it would be a guess; do it only if the timing lines point at pictures. Upstream's Samsung Auto tier is "low", the fork's is "mid" (Performance Mode did not help).
- **2.2.3 (2026-12-09):** found by looking at the Q67A's own build and the renderer, not the TV: it runs the **legacy ES5 bundle** (the boot page's probe wants Chrome 94+), and Romanian server text with ș/ț went through canvas text (above; Home's genre chips and titles, 3 canvas nodes on a desktop census, 0 after). 1080p is the default again and the theme-song lookup no longer asks the server about Seerr and plugin-row ids (it answered 400). The lag is a sum of costs, not one cause: the server, resolution, Performance Mode and the upload limit were each shown not to matter, and the fork costs about what upstream does. Next: read "Frame timing" and, with recording on before launch, "Boot timing" from a 2.2.3 report.
