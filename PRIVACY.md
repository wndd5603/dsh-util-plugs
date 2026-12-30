# Privacy and local data

`dsh-util-plugs` is local-first. It runs no network service, collects no telemetry and stores no remote credentials. (Installation itself is performed by DSH from GitHub; the runtime rows below only write local files.)

## What is stored where

| Component | Data | Location |
|---|---|---|
| context-sentinel | team-hooks state (archive-cycle baselines, write-policy dedupe keys, reminder bookkeeping) | `$DSH_HOME/team-hooks-state.json` |
| message-bus | messages, routes, deliveries/read receipts, suppression records | SQLite at `$DSH_HOME/message-bus/bus.sqlite` (config `dbPath`; `~` expanded) |
| message-bus audits | `send-audit.jsonl`, `read-audit.jsonl`, `purge-audit.jsonl`, `web-audit.jsonl` — metadata only, never message bodies | next to `bus.sqlite` |
| message-bus Web 协作网络 | no browser storage; list/search/detail/delete go through the local `messageBus` Remote; search state is in memory | nothing persisted by the client |
| bulletin-board | boards, tasks, events and completion evidence | SQLite at `$DSH_HOME/bulletin-board/board.sqlite` (`DSH_BULLETIN_DB` overrides) |
| agent-apartment | agent homes (`agents/<id>/AGENTS.md`, `skills/`, `tools/`), leases, experience records, agent↔session bindings | `$DSH_HOME/apartment` by default; `root` config, `apartment_set_root` / `apartment_migrate` can move it |
| agent-memory | memories, tags, source session; superseded rows retained | SQLite at `$DSH_HOME/memory/memory.sqlite` (`DSH_MEMORY_DB` overrides) |
| agent-memory audits | `forget-audit.jsonl`, `reveal-audit.jsonl` — body-free metadata; the Web reveal/forget paths write them | next to `memory.sqlite` |
| knowledge-graph | nodes, edges, alias groups, FTS5 index, metadata | SQLite at `$DSH_HOME/knowledge-graph/graph.sqlite` (`DSH_KNOWLEDGE_GRAPH_DB` overrides) |
| team-bus | session network, aliases/routes, meeting registry, shared pitfalls | profile data directory (`data/session-network`; component `dataDir`) |
| agent-workflows | prompt-forge state, append-only ledger, verification artifacts and archived subagent runs | `<project>/.prompt-forge/` in the session workspace |
| workbench-bundle | read-only status; one-time pointer marker in the session log; artifact manifests and the current pointer | session log; `$DSH_HOME/artifacts/` (`current.json`, `history/`) |
| auto-backup | pre-write file snapshots and retention metadata | workspace `file_backups/` (config `backupDir`) |
| host-relaunch | pending token hash, handoff record, JSONL audit, supervisor log | `$DSH_HOME/restart/` |
| host-relaunch Web header button | no browser storage: status/prepare/confirm go through the local `relaunch` Remote | nothing persisted by the client |

## Defaults that limit exposure

- Tokens are stored only as SHA-256 hashes; no plaintext token is written to disk or audit logs.
- Host command lines/audit diagnostics are redacted by default (`diagnostics: redacted`); `full` is an explicit opt-in.
- Message bodies are not returned to the Web page by default: `webUi.exposeBody:false`.
- Web message deletion is off by default (`webUi.allowDelete:false`); permanent `message_purge` also requires `allowPurge:true` and `confirm:"PURGE"`.
- The memory page is masked by default; `webUi.allowMemoryReveal:false` and `webUi.allowMemoryForget:false` gate per-row reveal and forget, each with explicit confirmation and a body-free audit row.
- `memory_forget` requires `allowForget:true` (default `false`), an operator policy and `confirm:"FORGET"`.
- `restart_dsh` real restart requires `allowRealRestart:true`, a one-time token and the host PID suffix.
- `CAPABILITY_AUDIT.md` / `OPERATOR_ONLY_BOUNDARIES.md` contain no user data.

## Cleanup

Remove the bundle from the profile and its dependency entry. The data above is intentionally not deleted automatically (it may contain useful messages, memories, graph data or backups); delete it manually only after confirming the contents are no longer needed. `auto-backup` snapshots are copies of local project files and may contain user content; follow the project's own retention and ignore policy.

## Release hygiene

The package `files` whitelist ships runtime code and public documentation only (`index.js`, `cordis.patch.yml`, `plugins/`, `vendor/`, `client.js`, `README.md`, `CHANGELOG.md`, `PRIVACY.md`, `PUBLISHING.md`, `CAPABILITY_AUDIT.md`, `OPERATOR_ONLY_BOUNDARIES.md`, `LICENSE`). No tests, internal design docs, absolute paths, user names, API keys or session UUIDs are included. `npm run verify` scans the shipped files for internal paths; review public docs for private data before a release.
