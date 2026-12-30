# dsh-util-plugs — DSH 工具箱插件集

A single install that adds eleven independently switchable plugins to DeepSeek Harness.

一次安装，为 DeepSeek Harness 增加 11 个可独立启用的插件。

> Release policy: **no tag and no release unless the user explicitly asks.** The release script requires `--confirm-release`.

> Version: 2026.11.17-97 · Release tag: 0.0.4 · Not yet published on npm; install from GitHub.

## 演示 / Demos

![协作网络 / Agent Hub](docs/demo/collaboration.gif)

Clean-profile recording with synthetic data; no live credentials or private project data. See [docs/demo/README.md](docs/demo/README.md) to regenerate.

## English

### What it adds

`dsh-util-plugs` gives DeepSeek Harness context awareness, cross-session messaging with a Web **Agent Hub**, shared boards/tasks, persistent agent memory, a local knowledge graph, agent homes with leases and experience records, workflow presets, a workbench overview, automatic file backups and safe host restart. Install once, then enable only the plugins you need in Settings → Plugins.

### What is new in 0.0.4 (2026-12-30)

Release tag `0.0.4` ships package build `2026.11.17-97` (2026-12-30).

- **DSH 0.4.1 compatibility**: `engines.dsh` is now `>=0.2.0 <0.5.0`; the removed `ctx.root` is read through the Cordis root symbol (with a legacy fallback); Team identity falls back to `subagents.namesOf(agent).self` (gated by `agentTeams.isEnabled`) now that `agentTeams.membership` is gone; the dispatch guard accepts the new `send_message` argument `agent`; the advisor counts `subagent`/`subagent_fork` as delegation.
- **`plugin-console` removed**: DSH 0.4.x's built-in Plugins page and `plugin_manager` cover the same capability, so the bundle drops its second plugin manager and its browser UI. The shared client now composes **two halves** (message center + host relaunch); the bundle ships **eleven rows**.
- **`knowledge-graph` — the eleventh row (new)**: a recall layer built on `node:sqlite` (still **zero npm dependencies**). Nodes, labelled directed edges and FTS5 search live in one SQLite file. Twelve tools: `kg_node_upsert`, `kg_edge_add`, `kg_query` (multi-hop, depth ≤ 6, cycles cut per path, `where` over edge props), `kg_search`, `kg_alias_upsert/list/remove`, `kg_node_delete`, `kg_edge_delete`, `kg_graph_drop`, `kg_stats`, `kg_dump` (Mermaid or JSON). Bulk helpers: `scripts/import-graph.mjs` and `scripts/import-aliases.mjs`.
- **Alias expansion makes a miss explainable**: `kg_alias_upsert` links surface forms; `kg_search` expands them one hop and lists the forms it used. Strong forms expand by default; weak forms (a word that also names other concepts) are stored but held back unless `includeWeak` asks, and the response reports them in `weakExcluded`. Operators (`OR`, `-term`, quotes) are never rewritten.
- **CJK search works**: FTS5 `unicode61` treats a run of Chinese as one token, so the row indexes CJK per character and rewrites a CJK query into an adjacent-token phrase; ASCII and FTS5 operators pass through unchanged.
- **Auto-backup is lossless and fully accounted**: snapshots are never deleted; older ones are gzipped under per-file and global budgets. Whole-directory name-format accounting, legacy snapshot history, a global-budget `auto_backup_compact`, per-root counters and out-of-pool rollback anchors (-91 … -97; -89/-90 introduced lossless history and the plain-count budget).
- **Message-bus and recall observability**: `autoResumeState` explains history replays, `envelopeMine` gives caller-scoped envelope counts, `countsMine`/`countsSummary` separate global and caller scopes, `targetPermission`/`replyExpectation` describe live delivery, and pending reminders key off unread state (-67, -69, -72, -73, -94, -95).
- **Workbench, archive and network clarity**: one first-turn workbench pointer, a version caveat plus observable markers, archive-root configuration and archive-path ownership, and `network_info` limited to live/active sessions rather than stale DB rows (-74 … -84).
- **Status and diagnostics**: effective/summary fields on status tools, recall scope labels, reply-channel visibility for confined targets and the settings-schema fix for `message-bus.notFoundPolicy` (-63, -64, -65, -68).

### Build history

Per-build details for package builds `2026.11.17-1` through `-97` live in [`CHANGELOG.md`](CHANGELOG.md); 0.0.4 ships build `2026.11.17-97`. The section above summarises user-facing changes, not the internal build sequence.

### Install from GitHub

```sh
dsh plugin --profile web add github:wndd5603/dsh-util-plugs#0.0.4
```

The package is self-contained: all eleven runtime plugins live under `vendor/`; no npm publish is required.

> **All eleven rows mount.** `knowledge-graph` is the recall layer: FTS5 over node text with CJK tokenisation, plus alias expansion so one name finds every surface form of a concept. It exists because keyword search fails by *missing* things, not by returning too much — see [`vendor/knowledge-graph/README.md`](vendor/knowledge-graph/README.md).

### The eleven plugins

| Plugin | What it adds | Docs |
|---|---|---|
| `context-sentinel` | Context occupancy, per-turn `[ctx]` signal, archive reminders and optional guard rails. | [`vendor/context-sentinel/README.md`](vendor/context-sentinel/README.md) |
| `message-bus` | Local SQLite cross-session messaging, delivery/read state, strict-mode approval, queue/audit paging, `autoResume`, Agent Hub. | [`vendor/message-bus/README.md`](vendor/message-bus/README.md) |
| `bulletin-board` | Shared boards/tasks with owner/CAS, statuses, dependencies, search, pagination and digest. | [`vendor/bulletin-board/README.md`](vendor/bulletin-board/README.md) |
| `agent-apartment` | Agent homes/AGENTS.md, leases, experience records, root migration/backup/restore and `collaboration_recall`. | [`vendor/agent-apartment/README.md`](vendor/agent-apartment/README.md) |
| `agent-memory` | Persistent SQLite memory: remember/search/list/digest/quality/supersede and operator-gated forget. | [`vendor/agent-memory/README.md`](vendor/agent-memory/README.md) |
| `knowledge-graph` | Recall layer on `node:sqlite` (zero npm deps): FTS5 search with CJK tokenisation, alias expansion, node/edge traversal, Mermaid export. | [`vendor/knowledge-graph/README.md`](vendor/knowledge-graph/README.md) |
| `team-bus` | Session network, aliases, meeting registry/permissions/CAS, shared pitfalls and coordination skills. | [`vendor/team-bus/README.md`](vendor/team-bus/README.md) |
| `agent-workflows` | Prompt Architect / prompt-forge workflow tools and the `prompt-forge` skill. | [`vendor/agent-workflows/README.md`](vendor/agent-workflows/README.md) |
| `workbench-bundle` | Read-only `workbench_status()` overview and first-turn capability pointer. | [`vendor/workbench-bundle/README.md`](vendor/workbench-bundle/README.md) |
| `auto-backup` | Pre-write file snapshots, lossless history (older snapshots gzipped, never deleted), history/diff tools and `auto_backup_status()`. | [`vendor/auto-backup/README.md`](vendor/auto-backup/README.md) |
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
- Safe defaults: `allowPurge:false`, `notFoundPolicy:'reject'`, `allowRealRestart:false`, `allowForget:false`, `webUi.exposeBody:false`, `webUi.allowDelete:false`, `webUi.allowMemoryReveal:false`, `webUi.allowMemoryForget:false`.
- message-bus live fields: `strictMode`, `autoResume`, `maxBodyChars`, `notFoundPolicy`, `crossPermissionGuard`.
- See [`PRIVACY.md`](PRIVACY.md) for local data locations and cleanup.

### Compatibility and uninstall

- DeepSeek Harness `>=0.2.0 <0.5.0`; Node.js `>=24`; host restart is Windows-first.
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

`dsh-util-plugs` 一次安装，为 DeepSeek Harness 增加 **11 个**可独立启用的插件：上下文感知、带 Web **协作网络**的跨会话消息、公告栏/任务板、持久记忆、**本地知识图谱**、带租约与经验记录的智能体公寓、工作流预设、工作台总览、自动备份和安全宿主重启。安装后在「设置 → 插件」中按需启用。

> **11 个插件项全部挂载。** `knowledge-graph` 是**召回层**：FTS5 全文索引 + 中文按字分词 + 别名扩展，让"搜到其中一个说法"就能命中整组概念。它存在的原因是关键词检索的失败模式是**漏**（假阴性）而不是多——详见 [`vendor/knowledge-graph/README.md`](vendor/knowledge-graph/README.md)。

### 0.0.4 新增（2026-12-30）

发布标签 `0.0.4` 交付包版本 `2026.11.17-97`（2026-12-30 发布）。

- **DSH 0.4.1 兼容**：`engines.dsh` 放宽为 `>=0.2.0 <0.5.0`；已移除的 `ctx.root` 改走 Cordis root 符号（保留旧版回退）；`agentTeams.membership` 消失后，Team 身份回退到 `subagents.namesOf(agent).self`（由 `agentTeams.isEnabled` 门控）；派活守卫接受新版 `send_message` 的 `agent` 参数；advisor 把 `subagent`/`subagent_fork` 计为委派。
- **删除 `plugin-console`**：DSH 0.4.x 的官方 Plugins 页与 `plugin_manager` 已覆盖同一能力，因此移除第二个插件管理器及其浏览器 UI。共享 client 现在由**两个半部**组成（消息中心 + 宿主重启）；bundle 仍为 **11 个 row**。
- **`knowledge-graph`：第 11 个插件项（新增）**：基于 `node:sqlite` 的召回层（仍**零 npm 依赖**）。节点、带标签有向边与 FTS5 检索共存于一个 SQLite 文件。十二个工具：`kg_node_upsert`、`kg_edge_add`、`kg_query`（多跳、深度上限 6、环路按路径切断、`where` 按边 props 过滤）、`kg_search`、`kg_alias_upsert/list/remove`、`kg_node_delete`、`kg_edge_delete`、`kg_graph_drop`、`kg_stats`、`kg_dump`（Mermaid 或 JSON）。批量导入：`scripts/import-graph.mjs`、`scripts/import-aliases.mjs`。
- **别名扩展让"搜不到"可解释**：`kg_alias_upsert` 把几种写法连成一组；`kg_search` 只扩展一跳并列出本次用到的写法。强别名默认参与扩展；弱别名（该词还指别的概念）会存下来，但只有 `includeWeak` 才使用，并在 `weakExcluded` 中报告。运算符查询（`OR`、`-term`、引号）不被改写。
- **中文可检索**：FTS5 `unicode61` 把整段中文当一个 token，本插件索引时按字分隔、查询时把中文串变成相邻 token 短语；ASCII 与 FTS5 语法原样保留。
- **auto-backup 无损且统计完整**：快照永不删除，旧快照按每文件/全局预算压缩为 `.gz`。全目录命名格式统计、旧命名快照历史、执行全局预算的 `auto_backup_compact`、按项目根隔离的计数器与"出池"回滚锚点（-91 … -97；-89/-90 引入无损历史与明文计数预算）。
- **消息总线与召回可观测性**：`autoResumeState` 解释历史重放，`envelopeMine` 给出本会话信封计数，`countsMine`/`countsSummary` 区分全局与调用者口径，`targetPermission`/`replyExpectation` 描述实时投递，pending 提醒按未读状态触发（-67、-69、-72、-73、-94、-95）。
- **工作台、归档与网络口径**：单一首轮指针、版本滞后提示与可观察标记、可配置归档根与归档路径归属校验，`network_info` 只统计 live/active 会话而不是陈旧 DB 行（-74 … -84）。
- **状态与诊断**：状态工具增加 effective/summary 字段、召回范围标签、受限目标回信通道可见性、`message-bus.notFoundPolicy` 设置 schema 修复（-63、-64、-65、-68）。

### 构建历史

2026.11.17-1 至 -97 的逐构建记录见 [`CHANGELOG.md`](CHANGELOG.md)；0.0.4 发布包为 2026.11.17-97 构建。上面只列面向用户的变化摘要，不展开内部构建顺序。

### 从 GitHub 安装

```sh
dsh plugin --profile web add github:wndd5603/dsh-util-plugs#0.0.4
```

安装包自带全部运行代码（11 个插件位于 `vendor/`），无需先发布 npm。

### 11 个插件

| 插件 | 提供什么 | 文档 |
|---|---|---|
| `context-sentinel` | 上下文占用、每轮 `[ctx]` 提示、归档提醒与可选护栏。 | [`vendor/context-sentinel/README.md`](vendor/context-sentinel/README.md) |
| `message-bus` | 本地 SQLite 跨会话消息、投递/已读状态、严格模式审批、队列/审计分页、`autoResume`、协作网络。 | [`vendor/message-bus/README.md`](vendor/message-bus/README.md) |
| `bulletin-board` | 共享任务板：属主/CAS、状态、依赖、搜索、分页与 digest。 | [`vendor/bulletin-board/README.md`](vendor/bulletin-board/README.md) |
| `agent-apartment` | 智能体主目录/AGENTS.md、租约、经验记录、根迁移/备份/恢复与 `collaboration_recall`。 | [`vendor/agent-apartment/README.md`](vendor/agent-apartment/README.md) |
| `agent-memory` | 持久 SQLite 记忆：remember/search/list/digest/quality/supersede 与受门禁的 forget。 | [`vendor/agent-memory/README.md`](vendor/agent-memory/README.md) |
| `knowledge-graph` | 召回层（`node:sqlite`，零 npm 依赖）：FTS5 全文检索 + 中文按字分词 + 别名扩展 + 节点/边遍历与 Mermaid 导出。 | [`vendor/knowledge-graph/README.md`](vendor/knowledge-graph/README.md) |
| `team-bus` | 会话网络、别名、会议注册/权限/CAS、共享坑点与协作技能。 | [`vendor/team-bus/README.md`](vendor/team-bus/README.md) |
| `agent-workflows` | Prompt Architect / prompt-forge 工作流工具与 `prompt-forge` skill。 | [`vendor/agent-workflows/README.md`](vendor/agent-workflows/README.md) |
| `workbench-bundle` | 只读 `workbench_status()` 总览与首轮能力提示。 | [`vendor/workbench-bundle/README.md`](vendor/workbench-bundle/README.md) |
| `auto-backup` | 写前文件快照、无损历史（旧快照压缩不删除）、任意版本对比与 `auto_backup_status()`。 | [`vendor/auto-backup/README.md`](vendor/auto-backup/README.md) |
| `host-relaunch` | 两步安全重启、Web 顶栏按钮与会话恢复。 | [`vendor/host-relaunch/README.md`](vendor/host-relaunch/README.md) |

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
- 安全默认：`allowPurge:false`、`notFoundPolicy:'reject'`、`allowRealRestart:false`、`allowForget:false`、`webUi.exposeBody:false`、`webUi.allowDelete:false`、`webUi.allowMemoryReveal:false`、`webUi.allowMemoryForget:false`。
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
