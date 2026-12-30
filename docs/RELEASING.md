# Release workflow (dev → master → tag → GitHub Release)

> **默认不 tag、不 release。**
> 只有用户明确要求发布，并且在命令中传入 `--confirm-release`，才允许执行 `scripts/release.mjs`。
> 未传 `--confirm-release` 时脚本会打印说明并 `exit 2`，不产生任何 git/网络副作用。

Everything is driven by `scripts/release.mjs`; do **not** paste release notes through the shell or edit a release by hand. Notes are read from a UTF-8 file, so Chinese, emoji and backticks are preserved.

## 1. Prepare on dev

1. Make sure the tree is clean and the release content is committed on **dev**. The script tags the commit it fast-forwards `master` to, so every doc/code change that belongs in the release must already be on `dev`.
2. Run the checks:

   ```sh
   npm test                 # 56 tests
   npm run verify           # SCAFFOLD-OK: one bundle, 11 rows, zero npm dependencies, one composed client module
   npm run verify:client    # CLIENT-OK: 2 client halves
   ```

3. Write the public release notes:

   ```text
   docs/releases/<tag>.md   # UTF-8 markdown, user-facing
   ```

   Use `docs/releases/0.0.4.md` as the template. Do not include internal workspace paths or planning language.

4. Confirm the tag does not already exist, locally or remotely:

   ```sh
   git tag --list <tag>
   git ls-remote --tags origin <tag>
   ```

5. Commit the notes (and any docs updates) on `dev`, then push `dev`:

   ```sh
   git switch dev
   git add docs/releases/<tag>.md README.md CHANGELOG.md ...
   git commit -m "release: prepare <tag>"
   git push origin dev
   ```

## 2. Run the release script

```sh
node scripts/release.mjs --confirm-release --tag 0.0.4 --notes docs/releases/0.0.4.md
```

Use the next semver tag in place of `0.0.4` for a later release. Without `--confirm-release` the script exits 2 before touching git or the network; that flag is the explicit “the user asked for this release” switch.

What the script does:

1. Requires a clean worktree.
2. `git fetch origin --tags`; `git checkout master`; `git merge --ff-only dev`; `git push origin master`.
3. Creates an annotated tag on that commit and pushes it. If the tag already exists, the script fails unless `--force` is passed.
4. Runs `npm pack` through Node's bundled `npm-cli.js` (Windows-safe) from the checked-out tree and renames the result to `dsh-util-plugs-<tag>.tgz`.
5. Creates or updates the GitHub Release for the tag, with `body` read verbatim from the UTF-8 notes file.
6. Uploads or replaces the `.tgz` asset.

Auth: `GITHUB_TOKEN`, or the password from `git credential fill` for github.com. The token is never printed.

## 3. Verify after the release

- `git ls-remote origin refs/heads/master refs/tags/<tag>` — the tag is annotated and resolves to the same commit as `master`.
- `git status` is clean; the working branch is `master` or `dev` at that same commit (both should point at the release commit unless later dev work has started).
- The GitHub Release page shows the tag, the expected name and the full notes text (no control characters; `\n`/`\t` only), and the asset `dsh-util-plugs-<tag>.tgz`.
- Download or inspect the asset name; `npm pack --dry-run --json` from the release commit lists only the whitelisted files.
- The install command in the README uses the new tag: `github:wndd5603/dsh-util-plugs#<tag>`.

`--skip-git` re-packs the current tree and re-uploads the release body/asset; it is **not** a read-only check. Use the remote/API checks above to verify; do not re-run the upload just to inspect.

## Re-release an existing tag (author authorisation required)

```sh
node scripts/release.mjs --confirm-release --tag 0.0.4 --notes docs/releases/0.0.4.md --force
```

`--force` moves the tag to the current `master` and replaces the release body and asset. It rewrites a published tag, so use it only when the author explicitly asks to re-release that version. Do not hand-edit release text with `gh release edit` or shell heredocs.

## Versioning

- Git/Release tag: semver (`0.0.4`; next `0.0.5`).
- `package.json` keeps the date build version (`2026.11.17-97` for 0.0.4); the release asset is named by the Git tag (`dsh-util-plugs-0.0.4.tgz`).
- `0.0.3` was package build `2026.11.17-62`; `0.0.4` ships builds `-63` … `-97` plus the knowledge-graph and DSH 0.4.1 compatibility changes.
- Never reuse a tag for different content without `--force` and explicit author approval.
