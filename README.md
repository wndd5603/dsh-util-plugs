# dsh-util-plugs — DSH 工具箱插件集

A single install that adds eleven independently switchable plugins to DeepSeek Harness.

一次安装，为 DeepSeek Harness 增加 11 个可独立启用的插件。

> Release policy: **no tag and no release unless the user explicitly asks.** The release script requires `--confirm-release`.

> Version: 2026.11.17-97 · Release tag: 0.0.3 · Not yet published on npm; install from GitHub.

## 演示 / Demos

![协作网络 / Agent Hub](docs/demo/collaboration.gif)

![插件控制台 / Plugin console](docs/demo/plugin-console.gif)

Clean-profile recordings with synthetic data; no live credentials or private project data. See [docs/demo/README.md](docs/demo/README.md) to regenerate.

## English

### What it adds

`dsh-util-plugs` gives DeepSeek Harness context awareness, cross-session messaging with a Web **Agent Hub**, shared boards/tasks, agent homes and teams, persistent agent memory, team coordination, workflows, a workbench overview, automatic file backups, safe host restart and a local knowledge graph. Install once, then enable only the plugins you need in Settings → Plugins.

### Unreleased (dev branch; the version number is the author's call)

- **DSH 0.4.1 compatibility** (the 2026-12-30 upgrade): `engines.dsh` widened to `>=0.2.0 <0.5.0`; the removed `ctx.root` is read through the Cordis root symbol with a legacy fallback; Team identity falls back to `subagents.namesOf(agent).self` (gated by `agentTeams.isEnabled`) now that `agentTeams.membership` is gone; the dispatch guard also accepts the new `send_message` argument `agent`. `plugin-console` and its browser UI were **removed**: DSH 0.4.x's built-in Plugins page and `plugin_manager` tool cover the same ground. The bundle is now eleven rows.
- **`knowledge-graph`: the eleventh plugin row** (new). Its purpose is **recall**: keyword search fails by silently missing things when the chosen word differs from the stored one. Nodes, labelled directed edges and FTS5 full-text search live in one SQLite file, stored through Node 24's built-in `node:sqlite` — so the bundle keeps **zero npm dependencies**. Twelve tools: `kg_node_upsert`, `kg_edge_add`, `kg_query` (multi-hop, depth cap 6, cycles cut per path, `where` filter over edge props), `kg_search` (alias-expanding), `kg_alias_upsert`, `kg_alias_list`, `kg_alias_remove`, `kg_node_delete`, `kg_edge_delete`, `kg_graph_drop`, `kg_stats`, `kg_dump` (Mermaid or JSON).
- **Alias expansion**: `kg_alias_upsert({canonical:'种植坑', aliases:['空坑','坑','slot']})` makes `kg_search({text:'种植坑'})` find a node that only ever says "空坑", and the response lists the surface forms it used, so a miss is explainable. Expansion is one hop, a surface form may belong to several concepts (reported, not silently resolved), `expand:false` disables it, and operator queries are never rewritten.
- **Chinese text is searchable**: FTS5's `unicode61` treats a run of CJK as a single token, so the row indexes CJK per character and turns a CJK query into an adjacent-token phrase; "光标穿透" therefore hits. ASCII and `OR` / `-term` syntax pass through unchanged.

### What is new in 2026.11.17-97 (dev)

- **Docs now match the eleven rows**: eight vendor READMEs said "eight plugins" / "8 个插件项" (and `plugin-console` called itself "the 8th row"), the root README pinned `Release tag: 0.0.2`, and `memory_remember` never stated its key rule (`2–5` `/`-joined segments of `a-z0-9._-`). All corrected.
- **Out-of-pool anchors: any nesting depth** (docs): a subdirectory is skipped *without being descended into* (`index.js:380-386`), so `anchors/a/b/c/` is as invisible to the hook as `anchors/` — never counted, compressed or deleted.
- **`envelopeMine` makes envelope counts comparable**: `envelope` is global across all recipients while `countsMine.unread` is per recipient, so "0 unread but N unconsumed" looked like duplicate delivery. `envelope` now states its `scope`/`note`, and `envelopeMine{sessionId, envelopes, consumedEnvelopes}` gives the caller's own numbers.
- **Rollback anchors documented as an out-of-pool pattern**: the plain window and the global budget sort by time, so any snapshot can eventually be gzipped. A priority scheme for hand-made batches was evaluated and **rejected** (it fights the plain-count budget); instead copy the anchor into a subdirectory of `file_backups/` — the hook scans regular files only, so it is never counted, compressed or deleted.
- **`autoResumeState` diagnoses "phantom re-delivery"**: `agents.resume()` replays session history, so an already-read `[message-bus] …` envelope can re-appear in context **with no restart**. `message_bus_status` exposes `autoResumeState{…, last{at, sessionId, caller, reason, preset, model, historyReplayed}}`.
- **Snapshot accounting covers the whole backup dir**: status and the global gzip budgets used to see only names written by the current hook, so on a project with mostly pre-redesign names the thresholds never fired. `current` / `legacy` / `unknown` names are now all counted, and `formatCounts` + `statsCrossCheck` show it.
- **Legacy snapshots are addressable**: `auto_backup_history` / `auto_backup_show` match by basename suffix, so old snapshots can be listed and diffed too.
- **`auto_backup_compact` runs the global budget**: previously it only trimmed the per-file window, so a spread-out directory reported `wouldChange: 0` while over budget. Dry run now reports `perFileWindow` and `global.wouldCompress`.
- **Per-root counters**: `counters` no longer mix workspaces in one host process.
- Also in -91 (docs/test only): the auto-backup README and the redesign doc state the lossless model (never delete; older snapshots are gzipped).

### What is new in 2026.11.17-90 (dev)

- **Subenv task output**: lossless JSON task views; completed result present, queued/running omit fake result.
- **Embedded subenv uses host ctx.llm**: no separate provider JSON/key; route from DSH providers/models, configurable via `subenv.provider/model`.
- **Memory operator reveal**: masked memory list + per-row reveal with confirm + `reveal-audit.jsonl`; `webUi.allowMemoryReveal` default false.
- **Single collaboration tab**: removed duplicate `collaboration`; 协作网络 is the single operational console.
- **Subenv section**: embedded status/provider + task results in 协作网络.
- **Legacy detail restored**: old Web tasks/memory/meeting detail returns full content; visibility API remains redacted.
- **Subenv visibility**: summary shows embedded mode/provider (degraded=partial).
- **Embedded subenv**: provider + task runner in the host process; no port/token; Subenv tab reads embedded status; `subenv_task_*` tools. `subenv.mode` defaults `embedded`.
- **Collaboration UI filters**: keyword + status filters for Inbox/Tasks/Meetings/Memory, Apply/Clear, Enter-to-apply.
- **Subenv UI bridge**: Subenv tab probes local RPC health/provider/tasks; token never returned.
- **Legacy Web redaction**: Web tasks/memory/meeting detail strip description/metadata/content/body; tool APIs keep full data.
- **Visibility filters**: task status/assignee/query, meeting status/query, memory scope/query, message keyword.
- **Read-only capability declaration**: `capabilities:{reads:true,writes:false,reveal:false}`; no unauthenticated destructive controls.
- **Task evidence JSON fix**: parse text metadata before reading completion evidence; corrupt metadata degrades safely.
- **Host-enforced scope**: no client profile/workspace selector; summary returns `scope:{mode:"host",enforced:true}`. Cross-host isolation is by process/profile dir, not a fake in-host tenant switch.
- **Detail projection tests**: `visibilityDetailOf` pure projection; body-free message, nested evidence, redaction, NOT_FOUND.
- **Visibility contract hardening**: aggregate `partial`, page `version/nextCursor/error`, pagination tests.
- **Visibility review fixes**: task rows are body/metadata-free; task evidence reads the nested task metadata; Overview uses `visibilitySummary` with as-of.
- **Runtime/evidence view**: Runtime shows apartment/lease counts without paths; detail has a separate evidence block and redaction markers; Subenv is explicitly not configured.
- **Collaboration Inbox/Tasks views**: list + detail via `visibilityPage/detail`; body/content remains hidden and redaction markers are shown.
- **Visibility page/detail API**: `visibilityPage` returns safe domain rows; `visibilityDetail` returns body-free message/task detail with evidence and redaction markers; unknown domains are `DOMAIN_UNAVAILABLE`.
- **Visibility summary API**: `visibilitySummary` returns six domain cards with `ready|empty|unavailable`, host-enforced scope, as-of, and no body.
- **Collaboration Center shell**: new `collaboration` sidebar entry + six-card overview + tabs; unavailable domains are marked, not faked as zero; settings section at order 25.
- **Meeting action lifecycle**: `meeting_action_update` assigns/closes one action; digest stops counting non-pending rows.
- **Read audit**: every successful read appends a body-free `read-audit.jsonl` row.
- **Memory supersede**: `memory_supersede` keeps the old row as an audit trail, marks `superseded_by`, and hides it from default search/list; `includeSuperseded:true` shows it.
- **Web forget audit + purge test**: Web `memoryForget` writes a body-free audit row; the enabled `message_purge` path has a regression test for `purge-audit.jsonl`.
- **Memory-forget operator identity**: `memory_forget` requires `allowForget:true` **and** a danger-full-access sandbox policy; workspace-write sessions are FORBIDDEN.
- **Purge tombstone**: `message_purge` writes a body-free `purge-audit.jsonl` tombstone; `allowPurge:false` remains the default.
- **Queue default scoping**: `message_queue()` without `to` defaults to the caller; cross-recipient `to` is FORBIDDEN.
- **Web memory-forget gate**: `webUi.allowMemoryForget=true` + `confirm:"FORGET"` is required; the tool path remains gated by `allowForget`.
- **Ack/queue recipient checks**: `message_ack` denies third-party read receipts, and `message_queue({to})` refuses a target that is not the caller; `message_purge` stays disabled unless `allowPurge:true`.
- **Lease fencing and ownership**: one active lease per task, monotonic per-task `fencing_token`, owner-checked release, and `LEASE_CONFLICT` for a second claimant.
- **Send audit**: every accepted `message_send` appends one body-free row to `send-audit.jsonl` (actor, target, messageId, subject, bytes, sha256, flags, targetState).
- **Caller-scoped job reaper**: `job_reap` dry-runs by default; with `dryRun:false` + `confirm:"REAP"` it cancels only the caller's live jobs older than `staleMs` (default 15 min).
- **Memory forget operator gate**: `memory_forget` defaults to disabled (`allowForget:false`); when enabled it requires `confirm:"FORGET"` and appends an audit row to `memory/forget-audit.jsonl`.
- **Web body exposure default-off**: `webUi.exposeBody=false` by default; the Web Remote has no caller identity, so `messageBus.get` is body-redacted and list snippets are empty unless an operator opts in.
- **Default stale digest**: `bulletin_digest` applies `staleAfterHours=24` when no explicit SLA/`updatedBefore` is supplied, so stale active tasks are visible without a remembered SLA.
- **Archive ownership**: the manual-compaction reminder only resolves the caller's own `team/members/<role>/ARCHIVE_*.md`; foreign remembered paths are ignored and the fallback is the caller's role directory.
- **Artifact manifest**: `artifact_manifest` creates an immutable content-addressed manifest for a real artifact and can explicitly promote it to the single `artifacts/current.json` pointer; previous pointers are archived under `history/`.
- **Message-bus P0 hardening**: `message_read` now allows only the recipient or sender and returns FORBIDDEN for a missing/third-party caller; wake envelopes are typed `source.kind:'peer-message'` with sender identity; `message_bus_status` exposes `counts.unread`, and the pending reminder also fires for unread messages.
- **Task completion evidence**: `bulletin_task_complete` requires `{artifactId, sha256, checkResult}`; completion state and event are transactional, and `bulletin_task_update` cannot set `status=completed`.
- **Workbench self-report**: `workbench_status` reports the installed `dsh-util-plugs` bundle itself.

### What was new in 2026.11.17-1 (dev)

- **Agent Hub reliability**: the sidebar entry and panel are registered even before a conversation is selected; `remote.agentApartment` is resolved lazily, so a missing apartment row can no longer make the whole Agent Hub disappear.
- **Message delivery contract**: `message_send` reports `targetState` / `deliveryState` / `reasonCode` / `route`; `notFoundPolicy` defaults to `reject` (use `queueUndeliverable:true` or `notFoundPolicy:'queue'` for the old queueing behavior); `maxBodyChars` defaults to 100000.
- **Queue/audit paging**: `message_queue` and `message_audit` expose `offset`/`total`/`hasMore`; suppressed and undelivered rows are independently filterable.
- **Task safety**: `bulletin_task_update` uses CAS (`expectedRevision`), owner/operator checks and state-machine guards; boards/tasks support `query`/`offset`/`limit`/`total`; overview counts come from a full SQL aggregate, not the first page.
- **Meeting safety**: `meeting_post` / `meeting_finalize` require a participant or convener; legacy convener aliases must claim via an alias route; finalize is CAS-protected; a cross-process sidecar lock prevents concurrent post/finalize from losing bodies.
- **Apartment safety**: `apartment_migrate` / `apartment_restore` expose `APARTMENT_RESTART_REQUIRED` until the host restarts; restore validates `manifest.root`, removes stale files and applies the pending DB atomically.
- **Web UI**: meeting detail pages with “Load more”, read-only Web read receipts, and a single shared client for Agent Hub, restart and plugin console.
- **Clean-profile E2E**: `dsh e2e-ui2` (not `dsh web`) is documented and verified: boot entry, client asset, both sidebar entries and console errors are asserted.

### Install from GitHub

```sh
dsh plugin --profile web add github:wndd5603/dsh-util-plugs#0.0.2
```

The package is self-contained: all eleven runtime plugins live under `vendor/`; no npm publish is required.

> **All eleven rows mount.** `knowledge-graph` is the recall layer: FTS5 over node text with CJK tokenisation, plus alias expansion so one name finds every surface form of a concept. It exists because keyword search fails by *missing* things, not by returning too much — see [`vendor/knowledge-graph/README.md`](vendor/knowledge-graph/README.md).

### The eleven plugins

| Plugin | What it adds | Docs |
|---|---|---|
| `context-sentinel` | Context occupancy, per-turn `[ctx]` signal, archive reminders and optional guard rails. | [`vendor/context-sentinel/README.md`](vendor/context-sentinel/README.md) |
| `message-bus` | Local SQLite cross-session messaging, delivery/read state, strict-mode approval, queue/audit paging, `autoResume`, Agent Hub. | [`vendor/message-bus/README.md`](vendor/message-bus/README.md) |
| `bulletin-board` | Shared boards/tasks with owner/CAS, statuses, dependencies, search, pagination and digest. | [`vendor/bulletin-board/README.md`](vendor/bulletin-board/README.md) |
| `agent-apartment` | Agent homes/AGENTS.md, leases, teams/memberships, task roles, experience, root migration/backup/restore. | [`vendor/agent-apartment/README.md`](vendor/agent-apartment/README.md) |
| `agent-memory` | Persistent SQLite memory with remember/search/list/forget/status. | [`vendor/agent-memory/README.md`](vendor/agent-memory/README.md) |
| `knowledge-graph` | Recall layer on `node:sqlite` (zero npm deps): FTS5 search with CJK tokenisation, alias expansion, node/edge traversal, Mermaid export. | [`vendor/knowledge-graph/README.md`](vendor/knowledge-graph/README.md) |
| `team-bus` | Session network, aliases, meeting registry/permissions/CAS, shared pitfalls and coordination skills. | [`vendor/team-bus/README.md`](vendor/team-bus/README.md) |
| `agent-workflows` | Team Coordinator and Prompt Studio workflow tools. | [`vendor/agent-workflows/README.md`](vendor/agent-workflows/README.md) |
| `workbench-bundle` | Read-only `workbench_status()` overview and first-turn capability pointer. | [`vendor/workbench-bundle/README.md`](vendor/workbench-bundle/README.md) |
| `auto-backup` | Pre-write file snapshots, retention and `auto_backup_status()`. | [`vendor/auto-backup/README.md`](vendor/auto-backup/README.md) |
| `host-relaunch` | Two-step safe restart, Web header button and session resume. | [`vendor/host-relaunch/README.md`](vendor/host-relaunch/README.md) |

Each plugin is independently switchable and configurable. The bundle version is 2026.11.17-97; individual plugins keep their own versions.

### Web UI

One shared client module powers two browser surfaces:

- **Agent Hub** — boards/tasks, agents/apartments, session/alias directory, messages, meetings and audit views in one sidebar page; works without an active conversation and shows a clear empty state.
- **Restart DSH** — a conversation-header button with PID suffix, typed confirmation and a block while sessions run or the safety lock is off.
- (The former Plugin Console is gone: use DSH 0.4.x's built-in Plugins page and the `plugin_manager` tool.)

All surfaces are UI-only for the model: agents read or request the same information through tools but cannot click panels.

### Memory recall

At the start of a session/task, use `memory_search`/`memory_list` to recall project memory; persist stable conclusions with `memory_remember`. The archive reminder also asks for this. See [`docs/MEMORY_RECALL_PROTOCOL.md`](docs/MEMORY_RECALL_PROTOCOL.md).

### Configuration and data

- Enable/disable and configure each plugin in Settings → Plugins.
- Local-first: no network calls and no credentials; SQLite/JSONL/backups stay under `$DSH_HOME` or the session workspace.
- Safe defaults: `allowPurge:false`, `notFoundPolicy:'reject'`, `allowRealRestart:false`.
- message-bus live fields: `strictMode`, `autoResume`, `maxBodyChars`, `notFoundPolicy`, `crossPermissionGuard`.
- See [`PRIVACY.md`](PRIVACY.md) for local data locations and cleanup.

### Compatibility and uninstall

- DeepSeek Harness `>=0.2.0 <0.3.0`; Node.js `>=24`; host restart is Windows-first.
- Remove the package from the profile or use the plugin manager. Data under `$DSH_HOME` is not deleted automatically.

### Release workflow

See [`docs/RELEASING.md`](docs/RELEASING.md): `dev` → `master` → tag → GitHub Release + `.tgz` asset via `node scripts/release.mjs`.

### Verify

```sh
npm run verify         # package structure and plugin entries
npm run verify:client  # shared client registration
```

### License

MIT © 2026 wndd5603

## 中文

### 这个安装包增加什么

`dsh-util-plugs` 一次安装，为 DeepSeek Harness 增加 **11 个**可独立启用的插件：上下文感知、带 Web **协作网络**的跨会话消息、公告栏/任务板、智能体公寓、持久记忆、**本地知识图谱**、团队协作、智能体工作流、工作台总览、自动备份和安全宿主重启。安装后在「设置 → 插件」中按需启用。

> **11 个插件项全部挂载。** `knowledge-graph` 是**召回层**：FTS5 全文索引 + 中文按字分词 + 别名扩展，让"搜到其中一个说法"就能命中整组概念。它存在的原因是关键词检索的失败模式是**漏**（假阴性）而不是多——详见 [`vendor/knowledge-graph/README.md`](vendor/knowledge-graph/README.md)。

### 未发布（dev 分支；版本号由作者决定）

- **DSH 0.4.1 兼容**（2026-12-30 升级）：`engines.dsh` 放宽为 `>=0.2.0 <0.5.0`；已移除的 `ctx.root` 改走 Cordis root 符号（保留旧版回退）；`agentTeams.membership` 消失后，Team 身份回退到 `subagents.namesOf(agent).self`（由 `agentTeams.isEnabled` 门控）；派活守卫同时接受新版 `send_message` 的 `agent` 参数。**删除 `plugin-console` row 及其浏览器 UI**：DSH 0.4.x 的官方 Plugins 页与 `plugin_manager` 工具已覆盖同一能力。现在共 11 个 row。
- **`knowledge-graph`：第 11 个插件项**（新增）。**它的目的是召回**：关键词检索遇到"词没选对"时会**静默漏掉**，而人不会知道漏了什么。节点 + 带标签有向边 + FTS5 全文检索，存储用 Node 24 内置的 `node:sqlite`，因此仍保持**零 npm 依赖**。十二个工具：`kg_node_upsert` / `kg_edge_add` / `kg_query`（多跳、深度上限 6、环路按路径切断、`where` 按边 props 过滤）/ `kg_search` / `kg_alias_upsert` / `kg_alias_list` / `kg_alias_remove` / `kg_node_delete` / `kg_edge_delete` / `kg_graph_drop` / `kg_stats` / `kg_dump`。
- **别名扩展**：`kg_alias_upsert({canonical:'种植坑', aliases:['空坑','坑','slot']})` 之后，`kg_search({text:'种植坑'})` 能命中只写了"空坑"的节点，且返回里列出本次用了哪些写法 ⇒ **"搜不到"是可解释的**。只扩展一跳；一个写法可属多组（会标注，不静默取第一个）；`expand:false` 关闭；含 `OR`/`-term` 的运算符查询不被改写。
- **中文可检索**：FTS5 的 `unicode61` 把整段中文当一个 token，本插件索引时按字加空格、查询时把中文串变成相邻 token 短语，因此"光标穿透"能命中；ASCII 与 `OR`/`-term` 语法原样保留。

### 2026.11.17-97 新增

- **文档与实际 11 个插件项对齐**：8 个 vendor README 仍写"eight plugins / 8 个插件项"（`plugin-console` 还自称"第 8 个"），根 README 仍写 `Release tag: 0.0.2`，`memory_remember` 从未说明 key 规则（2–5 段 `/` 连接、每段 `a-z0-9._-`）。均已修正。
- **出池锚点：任意嵌套深度**（文档）：目录条目被跳过且**从不进入**（`index.js:380-386`），所以 `锚点/a/b/c/` 与 `锚点/` 一样对钩子不可见——不计数、不压缩、不删除。
- **`envelopeMine` 让信封计数可比**：`envelope` 是全库口径、`countsMine.unread` 是按收件人，于是"0 未读但 N 未消费"看起来像重复投递。现在 `envelope` 带 `scope`/`note`，并新增 `envelopeMine{sessionId, envelopes, consumedEnvelopes}` 给出本会话口径。
- **回滚锚点定为"出池"模式**：明文窗口与全局预算都按时间排序，任何快照最终都可能被压缩。曾评估"手工批次优先保留明文"的方案并**否决**（会与明文预算冲突）；改为把锚点**复制**到 `file_backups/` 子目录——钩子只扫直属普通文件，子目录不计数、不压缩、不删除。
- **`autoResumeState` 让"幽灵重投"可诊断**：`agents.resume()` 会重放会话历史，因此一条**已读**的 `[message-bus] …` 信封可以在**没有任何重启**的情况下重新出现在上下文里。`message_bus_status` 现在返回 `autoResumeState{…, last{at, sessionId, caller, reason, preset, model, historyReplayed}}`，先看 `last.at` 就能排除"重复投递"。
- **快照统计覆盖整个备份目录**：状态与全局压缩阈值原先只认当前钩子写出的文件名，项目里若以旧命名为主，阈值就永不触发。现在 `current`/`legacy`/`unknown` 三类全部计入，并用 `formatCounts` + `statsCrossCheck` 明示"工具看到的"与"磁盘实有的"是否一致。
- **旧命名快照可检索**：`auto_backup_history` / `auto_backup_show` 按 basename 后缀匹配，旧快照也能列出、读取与对比。
- **`auto_backup_compact` 会执行全局预算**：原先只裁剪每文件明文窗口，快照分散在多文件时会误报 `wouldChange: 0`；现在干跑分别给出 `perFileWindow` 与 `global.wouldCompress`。
- **计数器按项目根隔离**：`counters` 不再把一个宿主进程内多个 workspace 的备份混在一起。
- 另含 -91（仅文档/测试）：auto-backup README 与改造文档改为"无损历史"口径（永不删除，旧快照压缩为 `.gz`）。

### 2026.11.17-90 新增

- **会议 action 生命周期**：`meeting_action_update` 可分配/关闭单个 action；digest 不再计非 pending 行。
- **记忆 supersede**：`memory_supersede` 保留旧行作审计并写 `superseded_by`；默认 search/list 隐藏，`includeSuperseded:true` 可查。
- **Web 删除审计 + purge 测试**：Web `memoryForget` 写无正文审计；启用 `message_purge` 路径有 `purge-audit.jsonl` 回归测试。
- **记忆删除 operator 身份**：`memory_forget` 需 `allowForget:true` **且** sandbox policy 为 danger-full-access；workspace-write 直接 FORBIDDEN。
- **purge tombstone**：`message_purge` 返回前写无正文 `purge-audit.jsonl`；`allowPurge:false` 仍是默认。
- **queue 默认 scope**：`message_queue()` 无 `to` 时默认只看调用者；跨收件人 `to` 仍 FORBIDDEN。
- **Web 记忆删除门**：Web Remote 需 `webUi.allowMemoryForget:true` + `confirm:"FORGET"`；工具路径仍由 `allowForget` 控制。
- **ack/queue 收件人校验**：`message_ack` 拒绝第三方读回执，`message_queue({to})` 拒绝非调用者目标；`message_purge` 仍默认禁用。
- **lease fencing / 归属**：每 task 唯一 active lease、per-task 单调 `fencing_token`、release 校验 owner、第二 claimant 返回 `LEASE_CONFLICT`；旧库自动加列。
- **发送审计**：每次成功 `message_send` 向 `send-audit.jsonl` 追加一行无正文审计（actor/target/messageId/subject/bytes/sha256/flags/targetState）。
- **调用者范围 job reaper**：`job_reap` 默认 dry-run；`dryRun:false` + `confirm:"REAP"` 才取消调用者自己超过 `staleMs`（默认 15min）的 live job。
- **记忆删除 operator 门**：`memory_forget` 默认禁用（`allowForget:false`）；开启后必须 `confirm:"FORGET"`，并写 `memory/forget-audit.jsonl` 审计。
- **Web 正文默认关闭**：`webUi.exposeBody=false`；Web Remote 没有调用者身份，默认 `messageBus.get` 正文脱敏、列表 snippet 为空，只有 operator 显式开启才返回正文。
- **默认 stale digest**：`bulletin_digest` 在未显式给 SLA/`updatedBefore` 时默认 `staleAfterHours=24`，无需记住 SLA 也能看到 stale 活跃任务。
- **归档归属**：手动压缩提醒只解析调用者自己的 `team/members/<role>/ARCHIVE_*.md`；记住的外部路径会被忽略，回退到本角色目录的最新归档。
- **工件清单**：`artifact_manifest` 为真实构建产物生成不可变 content-addressed manifest，可显式 promote 到唯一 `artifacts/current.json` 指针；旧指针归档到 `history/`。
- **消息总线 P0 加固**：`message_read` 只允许收件人或发件人读取，缺失/第三方 session 返回 FORBIDDEN；唤醒 envelope 使用 `source.kind:'peer-message'` 并带发送者身份；`message_bus_status` 增加 `counts.unread`，pending reminder 也对未读消息触发。
- **任务完成证据**：`bulletin_task_complete` 要求 `{artifactId, sha256, checkResult}`，状态与事件同事务；`bulletin_task_update` 不能再直接设 `status=completed`。
- **工作台自报**：`workbench_status` 会报告已安装的 `dsh-util-plugs` 自身。

### 2026.11.17-1 新增

- **协作网络稳定性**：即使还没选择会话，侧栏入口与面板也会注册；`remote.agentApartment` 改为惰性读取，apartment 未挂载不会再让整个协作网络消失。
- **消息投递契约**：`message_send` 返回 `targetState`/`deliveryState`/`reasonCode`/`route`；`notFoundPolicy` 默认 `reject`（旧行为用 `queueUndeliverable:true` 或 `notFoundPolicy:'queue'`）；`maxBodyChars` 默认 100000。
- **队列/审计分页**：`message_queue`、`message_audit` 提供 `offset`/`total`/`hasMore`；suppressed、undelivered 可独立过滤。
- **任务安全**：`bulletin_task_update` 增加 CAS（`expectedRevision`）、属主/operator 校验和状态机；任务板支持搜索/分页/total；overview 的 counts 改为全量 SQL 聚合。
- **会议安全**：`meeting_post`/`meeting_finalize` 仅 participant/convener 可用；legacy alias 需先 claim；finalize CAS；跨进程 sidecar 锁避免并发 post/finalize 丢正文。
- **公寓安全**：`apartment_migrate`/`apartment_restore` 后写操作返回 `APARTMENT_RESTART_REQUIRED`；restore 校验 `manifest.root`、清理多余文件、原子应用 pending DB。
- **Web 界面**：会议详情支持“加载更多”；Web 已读回执改为只读；同一 client 提供协作网络、重启与插件控制台。
- **clean profile E2E**：明确使用 `dsh e2e-ui2`（不是 `dsh web`），并断言 boot entry、client asset、双入口与 console errors。

### 从 GitHub 安装

```sh
dsh plugin --profile web add github:wndd5603/dsh-util-plugs#0.0.2
```

安装包自带全部运行代码（11 个插件位于 `vendor/`），无需先发布 npm。

### 11 个插件

| 插件 | 提供什么 | 文档 |
|---|---|---|
| `context-sentinel` | 上下文占用、每轮 `[ctx]` 提示、归档提醒与可选护栏。 | [`vendor/context-sentinel/README.md`](vendor/context-sentinel/README.md) |
| `message-bus` | 本地 SQLite 跨会话消息、投递/已读状态、严格模式审批、队列/审计分页、`autoResume`、协作网络。 | [`vendor/message-bus/README.md`](vendor/message-bus/README.md) |
| `bulletin-board` | 共享任务板：属主/CAS、状态、依赖、搜索、分页与 digest。 | [`vendor/bulletin-board/README.md`](vendor/bulletin-board/README.md) |
| `agent-apartment` | 智能体主目录/AGENTS.md、租约、团队/成员、任务角色、经验、根迁移/备份/恢复。 | [`vendor/agent-apartment/README.md`](vendor/agent-apartment/README.md) |
| `agent-memory` | 持久 SQLite 记忆：remember/search/list/forget/status。 | [`vendor/agent-memory/README.md`](vendor/agent-memory/README.md) |
| `team-bus` | 会话网络、别名、会议注册/权限/CAS、共享坑点与协作技能。 | [`vendor/team-bus/README.md`](vendor/team-bus/README.md) |
| `agent-workflows` | Team Coordinator 与 Prompt Studio 工作流工具。 | [`vendor/agent-workflows/README.md`](vendor/agent-workflows/README.md) |
| `workbench-bundle` | 只读 `workbench_status()` 总览与首轮能力提示。 | [`vendor/workbench-bundle/README.md`](vendor/workbench-bundle/README.md) |
| `auto-backup` | 写前文件快照、无损历史（旧快照压缩不删除）、任意版本对比与 `auto_backup_status()`。 | [`vendor/auto-backup/README.md`](vendor/auto-backup/README.md) |
| `host-relaunch` | 两步安全重启、Web 顶栏按钮与会话恢复。 | [`vendor/host-relaunch/README.md`](vendor/host-relaunch/README.md) |
| `knowledge-graph` | 召回层（`node:sqlite`，零 npm 依赖）：FTS5 全文检索 + 中文按字分词 + 别名扩展 + 节点/边遍历与 Mermaid 导出。 | [`vendor/knowledge-graph/README.md`](vendor/knowledge-graph/README.md) |

每个插件项都可独立启用、禁用和配置。安装包版本为 2026.11.17-97，各插件保留自己的版本号。

### Web 界面

同一份 client 模块提供两个浏览器入口：

- **协作网络**：公告栏/任务板、智能体公寓、会话/别名目录、消息、会议与审计，统一在一个侧栏页面；无活动会话也有入口和空态。
- **重启 DSH**：会话顶栏按钮，PID 后四位、输入确认词；有会话运行或安全锁关闭时禁用。
- （原插件控制台已删除：用 DSH 0.4.x 内置的 Plugins 页与 `plugin_manager` 工具。）

这两个界面都只供人操作：智能体可通过工具读取或请求同样信息，但不能点击面板。

### 配置与数据

- 在「设置 → 插件」中逐个启用/禁用/配置。
- 本地优先：无网络请求、无凭据；SQLite、JSONL 审计与备份保存在 `$DSH_HOME` 或会话工作区。
- 安全默认：`allowPurge:false`、`notFoundPolicy:'reject'`、`allowRealRestart:false`。
- message-bus 实时字段：`strictMode`、`autoResume`、`maxBodyChars`、`notFoundPolicy`、`crossPermissionGuard`。
- 本地数据位置与清理见 [`PRIVACY.md`](PRIVACY.md)。

### 兼容与卸载

- 兼容 DeepSeek Harness `>=0.2.0 <0.5.0`、Node.js `>=24`；宿主重启优先支持 Windows。
- 从 profile 移除安装包，或使用插件管理器卸载。`$DSH_HOME` 下的数据不会自动删除。

### 自检

```sh
npm run verify         # 安装包结构与插件项
npm run verify:client  # 共享 client 注册
```

### 许可证

MIT © 2026 wndd5603
