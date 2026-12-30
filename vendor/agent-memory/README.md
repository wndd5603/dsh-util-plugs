# dsh-agent-memory

Persistent project / agent / global memory for DeepSeek Harness.

- **Storage:** SQLite (WAL) at `$DSH_HOME/memory/memory.sqlite`; override with `DSH_MEMORY_DB`. Audit files live next to the DB: `forget-audit.jsonl`, `reveal-audit.jsonl`.
- **Tools:** `memory_remember` (upsert by scope+key), `memory_search`, `memory_list`, `memory_digest`, `memory_quality`, `memory_supersede`, `memory_forget`, `memory_status`.
- **Scopes:** `project` (default) / `agent` / `global`; tags and source session are recorded. Historical `team` rows may remain in the DB read-only.
- **Recall:** keyword search over content/key/tags (SQLite `LIKE`) plus scope filters; no embeddings. Use the `persistent-memory` skill and `memory_search` before complex tasks.
- **Quality contract:** `memory_remember` returns `quality { ok, issues, warnings, score }`; issues are advisory and never reject a write. `memory_quality` audits stored rows read-only.
- **Digest:** `memory_digest` returns counts (total/scopes/issue rows), latest keys and staleness, never memory bodies. With `digestInjection` enabled (default `true`) the row injects a once-per-session digest message. Stale threshold: 90 days.
- **Supersede:** `memory_supersede` creates a replacement and marks the old row `superseded_by`, keeping it for audit; default `memory_search`/`memory_list` hide it (`includeSuperseded:true` shows it).
- **Forget (operator-gated):** `memory_forget` requires config `allowForget:true` (default `false`), an operator policy (`danger-full-access`), and `confirm:"FORGET"`. It appends a body-free row to `forget-audit.jsonl`.
- **Web memory page (operator-gated):** content is masked by default. With `webUi.allowMemoryReveal:true` (default `false`) an operator can reveal one row after `confirm:"REVEAL"`; each reveal appends a body-free row to `reveal-audit.jsonl`. Web forget additionally requires `webUi.allowMemoryForget:true` (default `false`) and `confirm:"FORGET"`. Both Web switches live in the `message-bus` row config.
- **Privacy:** no network calls, no telemetry, no credentials; memory stays local.
