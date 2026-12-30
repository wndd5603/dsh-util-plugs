# Documentation index — dsh-util-plugs

The public overview is [`../README.md`](../README.md); the package's capability inventory is [`../CAPABILITY_AUDIT.md`](../CAPABILITY_AUDIT.md).

## Current guides

| Document | Purpose |
|---|---|
| [`../README.md`](../README.md) | Feature overview, installation, 0.0.4 highlights, the eleven rows, Web UI and compatibility |
| [`../CHANGELOG.md`](../CHANGELOG.md) | Per-build history (2026.11.16-2 … 2026.11.17-97) and the 0.0.4 release entry |
| [`../CAPABILITY_AUDIT.md`](../CAPABILITY_AUDIT.md) | Capability classes, row/tool map, operator boundaries and consistency checks |
| [`../OPERATOR_ONLY_BOUNDARIES.md`](../OPERATOR_ONLY_BOUNDARIES.md) | Human/operator confirmation gates and common misreads |
| [`../PRIVACY.md`](../PRIVACY.md) | Local data locations, secure defaults and cleanup |
| [`../PUBLISHING.md`](../PUBLISHING.md) | Release gate, clean-profile check, branch policy and release history |
| [`RELEASING.md`](RELEASING.md) | Release workflow (`dev` → `master` → tag → GitHub Release) |
| [`MEMORY_RECALL_PROTOCOL.md`](MEMORY_RECALL_PROTOCOL.md) | When to recall, how to write, key/quality rules, supersede and forget gates |
| [`ARCHIVE_PATHS.md`](ARCHIVE_PATHS.md) | Archive file naming, ownership and write-policy rules |
| [`AUTO_BACKUP_REDESIGN.md`](AUTO_BACKUP_REDESIGN.md) | Lossless backup design: never delete, gzip older snapshots, budgets and anchors |
| [`demo/README.md`](demo/README.md) | Synthetic 协作网络 recording and regeneration notes |
| [`releases/`](releases/) | Public release notes: [0.0.4](releases/0.0.4.md), [0.0.3](releases/0.0.3.md), [0.0.2](releases/0.0.2.md) |

Per-row documentation lives in `vendor/<row>/README.md`, including [knowledge-graph](../vendor/knowledge-graph/README.md), [agent-memory](../vendor/agent-memory/README.md), [workbench-bundle](../vendor/workbench-bundle/README.md) and [auto-backup](../vendor/auto-backup/README.md).

## Historical records

[`archive/`](archive/) contains dated snapshots from the 2026-11-17/18 development cycle. They are kept for traceability and are **not current instructions**: source paths (`packages/…`), test commands and live-state counts describe the pre-vendor workspace at that time. Each file carries an archive banner.

- [CLEAN_RECALL_TEST_PLAN_20261117.md](archive/CLEAN_RECALL_TEST_PLAN_20261117.md)
- [CLEAN_RECALL_TEST_RESULT_20261117.md](archive/CLEAN_RECALL_TEST_RESULT_20261117.md)
- [COLLAB_ONBOARDING.md](archive/COLLAB_ONBOARDING.md)
- [COLLAB_ONBOARDING_PLAN_20261117.md](archive/COLLAB_ONBOARDING_PLAN_20261117.md)
- [COLLAB_V3_IMPLEMENTATION_20261117.md](archive/COLLAB_V3_IMPLEMENTATION_20261117.md)
- [P0_VALIDATION_20261118.md](archive/P0_VALIDATION_20261118.md)
- [P2_CLOSURE.md](archive/P2_CLOSURE.md)
- [PIPE2_MIGRATION.md](archive/PIPE2_MIGRATION.md)
