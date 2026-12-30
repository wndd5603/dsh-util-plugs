# Publishing / tag checklist — dsh-util-plugs

**Current release: `0.0.4` (2026-12-30).** It ships package build **`2026.11.17-97`** and the GitHub Release asset **`dsh-util-plugs-0.0.4.tgz`**.

Future pushes and tags are **author actions**: agents prepare and verify locally, then wait for explicit author confirmation. Pass `--confirm-release` only when the author explicitly asked for that release; without it `scripts/release.mjs` prints the plan and exits 2 without touching git or the network.

## Repository layout

`dsh-util-plugs` is one self-contained DSH bundle:

- **one bundle, eleven switchable rows** (`cordis.patch.yml`): `context-sentinel`, `message-bus`, `bulletin-board`, `agent-apartment`, `agent-memory`, `knowledge-graph`, `team-bus`, `agent-workflows`, `workbench-bundle`, `auto-backup`, `host-relaunch`;
- all runtime code lives under `plugins/` + `vendor/`, and the root package has **zero npm dependencies**;
- one composed Web client (`client.js`) with **two halves**: the 协作网络 / message center and the host-relaunch header button. `plugin-console` was retired for DSH 0.4.x; the official Plugins page and `plugin_manager` replace it;
- `node scripts/verify-scaffold.mjs` (`npm run verify`) asserts the one-bundle / eleven-row / zero-dependency invariants and scans shipped files for internal paths;
- `npm test` covers the rows (message bus, bulletin evidence, memory, apartment, recall, auto-backup, knowledge-graph, …).

## Build and verification (before tagging)

```sh
node --version                  # >= 24
npm test                        # 56 tests
npm run verify                  # SCAFFOLD-OK: one bundle, 11 rows, zero npm dependencies, one composed client module
npm run verify:client           # CLIENT-OK: 2 client halves
node scripts/build-client.mjs   # only needed after changing a vendored client half
node --check index.js && node --check client.js && node --check plugins/*.js
```

`npm run verify` also performs the shipped-file scan. Public docs (`README.md`, `CHANGELOG.md`, `PRIVACY.md`, `PUBLISHING.md`, `CAPABILITY_AUDIT.md`, `OPERATOR_ONLY_BOUNDARIES.md` and every `vendor/*/README.md`) must contain no internal planning notes, absolute paths, credentials or session UUIDs.

## Clean-profile check (before a release candidate is approved)

Never test only after pushing. Use an isolated `DSH_HOME` and a spare port, so the live profile and workspace are untouched:

```sh
export DSH_HOME=/tmp/dsh-util-plugs-test
dsh plugin --profile plugs-test add --offline "git+file:///absolute/path/to/dsh-util-plugs#<candidate-tag-or-commit>"
dsh --profile plugs-test --dump-config
dsh --profile plugs-test web --port 13099 --no-open
```

Expected:

- the profile lists one bundle (`dsh-util-plugs`) and exactly the eleven row ids above, with no duplicate ids;
- boot output has no `skipping profile bundle` / `disabling profile plugin` lines for this bundle;
- the Web boot payload includes the composed client row (`dsh-util-plugs`);
- no bundled runtime module imports an npm package.

Then open the page and confirm the 协作网络 sidebar entry and the Restart header button; in **Settings → Plugins** the bundle exposes eleven rows. `plugin-console` must not appear.

## Release procedure

The full procedure is in [`docs/RELEASING.md`](docs/RELEASING.md). In short:

```sh
# notes are committed on dev first; the script then fast-forwards master and tags that exact commit
node scripts/release.mjs --confirm-release --tag <x.y.z> --notes docs/releases/<x.y.z>.md
```

What `scripts/release.mjs` does:

1. refuses to run without `--confirm-release` and a clean worktree;
2. fetches tags, checks out `master`, fast-forwards it from `dev`, and pushes `master`;
3. creates and pushes an annotated tag for the release (refusing an existing tag unless `--force` is explicitly authorised);
4. runs `npm pack` from the checked-out tree and renames the asset to `dsh-util-plugs-<tag>.tgz`;
5. creates or updates the GitHub Release with the notes file sent verbatim as UTF-8, then uploads/replaces the asset.

Auth comes from `GITHUB_TOKEN` or the password from `git credential fill` for github.com; the token is never printed.

## Release gate (capability consistency + privacy)

1. `CAPABILITY_AUDIT.md`, `OPERATOR_ONLY_BOUNDARIES.md`, `cordis.patch.yml`, and the tool registrations in `vendor/` agree. Update them in the same change.
2. `npm test` passes; `npm run verify` prints `SCAFFOLD-OK`; `npm run verify:client` prints `CLIENT-OK`.
3. A clean isolated profile installs, boots, lists eleven rows, and shows the two client surfaces (see above).
4. `npm pack --dry-run --json` lists exactly the whitelisted files in `package.json#files`: `index.js`, `cordis.patch.yml`, `plugins/`, `vendor/`, `client.js`, `README.md`, `CHANGELOG.md`, `PRIVACY.md`, `PUBLISHING.md`, `CAPABILITY_AUDIT.md`, `OPERATOR_ONLY_BOUNDARIES.md`, `LICENSE`. No tests, internal docs, `.git`, or tarballs.
5. Release notes exist at `docs/releases/<tag>.md` (UTF-8) and contain no internal planning language.

## Installing a release

No npm publish is involved. Install from the repository and the Git tag:

```sh
dsh plugin --profile web add github:wndd5603/dsh-util-plugs#0.0.4
```

The release asset `dsh-util-plugs-0.0.4.tgz` is attached to the GitHub Release for offline installation or inspection. Do **not** run `npm publish` / `pnpm publish` for this package unless a separate publish decision and identity review are made.

## Branches and release history

- **`master`** is the stable release branch; **`dev`** is the integration branch.
- Changes land on `dev` first. The release script fast-forwards `master` from `dev`; do not tag or push a release directly from a feature branch.
- Release tags are semver; the package keeps its date build version (`YYYY.MM.DD-N`). The release asset is named by the tag.
- Releases: `0.0.1` → `0.0.2` → `0.0.3` → **`0.0.4`** (package `2026.11.17-97`).
- `0.0.3` remains at package build `2026.11.17-62`; `0.0.4` ships builds `2026.11.17-63` … `-97` plus the knowledge-graph and DSH 0.4.1 compatibility changes.

## What must stay out of this repository

- `node_modules/`, pnpm store, generated tarballs, local logs and test homes.
- API keys, `.credentials*`, session UUIDs, user-home paths, private project data.
- Internal design notes, planning language, task IDs and local absolute paths. Only runtime code, public documentation and the vendored READMEs belong in a release.
