# dsh-team-bus — 会话网络与协作总线

Session-network toolkit for DeepSeek Harness: session network, identity/alias registry, meetings, shared pitfalls and coordination skills. Cross-session messaging is the separate `message-bus` row in the same bundle.

DeepSeek Harness 的会话网络工具包：会话网络、身份/别名注册、会议、共享坑点与协作技能。跨会话消息由同一安装包中的独立 `message-bus` 行提供。

> Version: 2026.11.4-1 · Not yet published on npm; install from GitHub.

## English

### What it brings

- **Session network** — `network_info()` shows sessions, aliases, liveness and contacts (read-only).
- **Identity & meetings** — alias registry, meeting records and shared pitfalls across sessions.
- **Five coordination skills** — `network-intro`, `session-meeting`, `team-bootstrap`, `delegation-priority`, `workspace-agents`.
  `team-bootstrap` is the single capability index: four classes (callable / conditional / UI-only /
  automatic hook), human-confirmation boundaries and three common misreads; it points to
  `CAPABILITY_AUDIT.md`.
- **Messaging** — the separate `message-bus` row provides `message_send`/`message_queue`/`message_read`; see [`../message-bus/README.md`](../message-bus/README.md).

Example:

```text
network_info()                 # who is reachable, aliases, roles
skill("team-bootstrap")        # start a team workspace
message_send({ to: "<alias>", body: "status: green" })
```

### Install from GitHub

```sh
dsh plugin --profile web add github:wndd5603/dsh-util-plugs#0.0.4
```

The bundle adds eleven plugins; enable `team-bus`. The packages are not published on npm yet; install from GitHub instead of `dsh plugin add dsh-team-bus`.

### Usage

Use `network_info()` to inspect the local session network and load a coordination skill when starting or joining a team. Send and read messages with the separate `message-bus` row.

### Configuration

Enable/disable the plugin and set its local data directory. Identity/alias/meeting state stays under the profile data directory; workspace files are read only where the session permission allows it.

### Permissions, compatibility & privacy

- Local SQLite and workspace reads only; no network calls and no credentials.
- DeepSeek Harness `>=0.2.0 <0.5.0`; Node.js `>=24`.
- Session-network data is local; uninstall retains data for recovery.

### Tests & uninstall

Run `npm test` from a source checkout; after installing the bundle, run `npm run verify`.

Disable or remove the plugin entry in Settings → Plugins. Remove the bundle from the profile if you no longer need any of its plugins. Local data under `$DSH_HOME` is not deleted automatically.

### License

MIT © 2026 wndd5603

## 中文

### 功能

- **会话网络**：`network_info()` 只读展示会话、别名、活跃度与联系方式。
- **身份与会议**：跨会话别名注册、会议记录、共享坑点。
- **5 个协作技能**：`network-intro`、`session-meeting`、`team-bootstrap`、`delegation-priority`、`workspace-agents`。
- **消息**：由同包独立的 `message-bus` 行提供 `message_send`/`message_queue`/`message_read`，见 [`../message-bus/README.md`](../message-bus/README.md)。

示例：

```text
network_info()                 # 可达会话、别名、角色
skill("team-bootstrap")        # 初始化团队工作区
message_send({ to: "<alias>", body: "状态：正常" })
```

### 从 GitHub 安装

```sh
dsh plugin --profile web add github:wndd5603/dsh-util-plugs#0.0.4
```

安装包会加入 11 个插件项；启用 `team-bus`。目前尚未发布到 npm，请从 GitHub 安装；不要使用 `dsh plugin add dsh-team-bus`。

### 使用

用 `network_info()` 查看本地会话网络；开始/加入团队时加载协作技能。消息的发送与读取由独立的 `message-bus` 行提供。

### 配置

可启用/禁用插件并设置本地数据目录。身份/别名/会议状态保存在 profile 数据目录；工作区文件仅在会话权限允许时读取。

### 权限、兼容与隐私

- 仅本地 SQLite 与允许的工作区读取；无网络请求、无凭据。
- 兼容 DeepSeek Harness `>=0.2.0 <0.5.0`、Node.js `>=24`。
- 会话网络数据保存在本地；卸载后保留以便恢复。

### 测试与卸载

源码目录内运行 `npm test`；安装包可用 `npm run verify` 自检。

在「设置 → 插件」中禁用或移除对应插件项；若不再使用整套插件包，可从 profile 卸载。`$DSH_HOME` 下的本地数据不会自动删除。

### 许可证

MIT © 2026 wndd5603
