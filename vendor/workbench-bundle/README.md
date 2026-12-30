# dsh-workbench-bundle — 工作台状态与能力索引

Read-only status and capability index for the `dsh-util-plugs` workbench.

`workbench-bundle` is the bundle's meta row: it registers the read-only `workbench_status` and `artifact_manifest` tools and injects a one-time first-turn capability pointer.

> Version: 2026.11.4-1 · Not yet published on npm; install from GitHub.

## English

### What it brings

- **`workbench_status()`** — one read-only call reporting installed/effective state, package version, enabled-in-profile, LICENSE presence, stale or changed entries, profile bundles and the artifacts capability pointer. It inspects the bundle's release packages (`dsh-util-plugs`, `dsh-context-sentinel`, `dsh-agent-workflows`, `dsh-team-bus`, `dsh-message-bus`, `dsh-workbench-bundle`).
  Version values come from package metadata and may lag the loaded module; the response lists observable markers so a fix can be verified by behaviour rather than by version alone.
- **`artifact_manifest()`** — creates an immutable, content-addressed manifest (sha256/size/buildId) for a real artifact and can explicitly promote it to the single `artifacts/current.json` pointer; earlier pointers are archived under `artifacts/history/`.
- **First-turn pointer** — up to 3 lines / 400 characters, injected once per session. It identifies the capability index, points to memory recall (`memory_search`/`memory_list` → `memory_remember`) and explains how to read a message body. A durable session-log marker prevents re-injection on resume, fork or compaction.

Example:

```text
workbench_status()
→ package state, profile bundles, stale entries, capability markers

artifact_manifest({ file: "dist/app.tgz", buildId: "2026-12-30.1", promote: true })
→ content-addressed manifest + current pointer
```

### Install from GitHub

```sh
dsh plugin --profile web add github:wndd5603/dsh-util-plugs#0.0.4
```

The bundle adds eleven plugins; enable `workbench-bundle`. Do not install the individual component bundles alongside it. The packages are not published on npm yet; install from GitHub instead of `dsh plugin add dsh-workbench-bundle`.

### Configuration

- `enabled` (default `true`) — register the tools and the pointer.
- `statusTool` (default `true`) — register `workbench_status`.
- `artifactTool` (default `true`) — register `artifact_manifest`.
- `pointer` (default `true`) — inject the one-time first-turn pointer.
- `pointerText` (default empty = built-in text, max 400 characters) — override the pointer body.
- `schemaVersion` (default `1`).

Component rows keep their own conservative defaults.

### Permissions, compatibility & privacy

- Reads local profile/package metadata; writes artifact manifests and pointers under `$DSH_HOME/artifacts`. No network calls and no credentials.
- DeepSeek Harness `>=0.2.0 <0.5.0`; Node.js `>=24`.
- Local-first; uninstall removes the plugin entries but leaves local data.

### Tests & uninstall

Run `npm test` from a source checkout; after installing the bundle, run `npm run verify`.

Disable or remove the plugin entry in Settings → Plugins. Remove the bundle from the profile if you no longer need any of its plugins. Local data under `$DSH_HOME` is not deleted automatically.

### License

MIT © 2026 wndd5603

## 中文

### 提供什么

- **`workbench_status()`**：一次只读调用，报告已安装/生效状态、包版本、profile 中是否启用、LICENSE 是否存在、是否有陈旧或已变更条目、profile bundles 以及 artifacts 能力指针。检查范围是本包的发布组件（`dsh-util-plugs`、`dsh-context-sentinel`、`dsh-agent-workflows`、`dsh-team-bus`、`dsh-message-bus`、`dsh-workbench-bundle`）。
  版本号来自包元数据，可能滞后于已加载模块；返回中列出可观察标记，便于按行为而不是仅按版本号验证修复。
- **`artifact_manifest()`**：为真实构建产物生成不可变、内容寻址的 manifest（sha256/size/buildId），可显式提升为唯一的 `artifacts/current.json` 指针；旧指针归档到 `artifacts/history/`。
- **首轮能力指针**：≤3 行 / ≤400 字，每会话只注入一次。它声明自己是能力索引，给出记忆召回入口（`memory_search`/`memory_list` → `memory_remember`）并说明如何读取消息正文；会话日志标记确保 resume/fork/压缩后不重复注入。

示例：

```text
workbench_status()
→ 包状态、profile bundles、陈旧条目、能力标记

artifact_manifest({ file: "dist/app.tgz", buildId: "2026-12-30.1", promote: true })
→ 内容寻址 manifest + 当前指针
```

### 从 GitHub 安装

```sh
dsh plugin --profile web add github:wndd5603/dsh-util-plugs#0.0.4
```

安装包会加入 11 个插件项；启用 `workbench-bundle`。不要与组件包同时安装。目前尚未发布到 npm，请从 GitHub 安装；不要使用 `dsh plugin add dsh-workbench-bundle`。

### 配置

- `enabled`（默认 `true`）：注册工具与首轮指针。
- `statusTool`（默认 `true`）：注册 `workbench_status`。
- `artifactTool`（默认 `true`）：注册 `artifact_manifest`。
- `pointer`（默认 `true`）：注入一次性首轮能力指针。
- `pointerText`（默认空 = 内置文本，最多 400 字）：覆盖指针正文。
- `schemaVersion`（默认 `1`）。

各组件保留自己的保守默认值。

### 权限、兼容与隐私

- 读取本地 profile/包元数据；把 artifact manifest 与指针写到 `$DSH_HOME/artifacts`。无网络请求、无凭据。
- 兼容 DeepSeek Harness `>=0.2.0 <0.5.0`、Node.js `>=24`。
- 本地优先；卸载会移除这些插件项，但保留本地数据。

### 测试与卸载

源码目录内运行 `npm test`；安装包可用 `npm run verify` 自检。

在「设置 → 插件」中禁用或移除对应插件项；若不再使用整套插件包，可从 profile 卸载。`$DSH_HOME` 下的本地数据不会自动删除。

### 许可证

MIT © 2026 wndd5603
