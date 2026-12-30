# P0 message-bus hardening — validation (2026-11-18, dev)

> **Historical snapshot — archived 2026-12-30.** This record was written during the 2026-11-17/18 development cycle against the pre-vendor source layout. Commands, paths, test counts and live-state snapshots reflect that time and may no longer match the current bundle. Current capabilities are described in [`../../README.md`](../../README.md), [`../../CAPABILITY_AUDIT.md`](../../CAPABILITY_AUDIT.md) and the per-row READMEs under `vendor/`.

## Scope

- `message_read` / legacy `pipe2_read_message`: only recipient or sender; missing/third-party caller is FORBIDDEN and writes no read receipt.
- Wake envelope source: `source.kind:"peer-message"` + `fromSession`/`fromDisplay`; never `kind:"user"`.
- Absence detection: `counts.unread`, `pendingSummary.unread`, pending reminder fires for unread-only sessions.
- Version `2026.11.17-2`.

## Unit tests (temporary SQLite, mock tool context)

```text
node --test scripts/test-message-bus-p0.mjs
tests 5 / pass 5 / fail 0
```

Covered: target/sender/third/missing session; `createPeerMessage`; distinct unread counts with dedupe/suppressed/foreign read receipts; apply-level FORBIDDEN without read receipt; unread-only reminder; `legacyTools:true` `pipe2_queue` is caller-scoped and a third party cannot read another recipient's body; sender read does not clear target unread.

## Scaffold

```text
npm run verify
SCAFFOLD-OK: one bundle, 11 rows, zero npm dependencies, one composed client module
```

## Blank-profile install (tarball, separate DSH_HOME)

```text
npm pack -> dsh-util-plugs-2026.11.17-2.tgz (485,715 B)
DSH_HOME=E:\work\tests\dsh-p0-blank-20261118
dsh plugin --profile p0-blank add --offline <tarball>  # PASS
```

- `--profile p0-blank --dump-config`: 11 rows, all expected ids.
- Web-template profile `p0-webcopy` + tarball: boot at `127.0.0.1:13400`; `__DSH_BOOT__.entries=73`; sidebar shows 插件控制台/协作网络; plugin console shows `dsh-util-plugs v2026.11.17-2 ... 11 rows · 0 failed`; console errors 0.
- **Final tarball after the legacy-queue fix**: 486,117 B; installed into a second fresh web-template profile (`final-blank`); boot at `127.0.0.1:13401`; entries 73; plugin console `11 rows · 0 failed`; console errors 0.
- UI screenshot outside the repo: `E:\work\tests\dsh-p0-blank-20261118\blank-plugin-console.png`.

## Limits

- No live two-session E2E for FORBIDDEN; the apply-level mock and store tests are the evidence.
- `legacyTools:true` `pipe2_queue` bypass found in independent review is fixed and regression-tested; still no live two-session bridge test.
- Web Remote message reads are not covered by this patch (no caller identity in that path); treat as remaining WARN.
- Merged wake envelopes: the source is attributed only when every item shares one sender; mixed-sender batches carry `fromSession:null`/`fromDisplay:null` (the text still lists each sender). This avoids false attribution; it is not per-item structured provenance.
- Committed/pushed dev as `c5ff6b4`, `983c8f7`, `0af56b6`; no tag/release. The author decides release.
