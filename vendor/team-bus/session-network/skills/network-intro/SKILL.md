---
name: network-intro
description: >-
  本机 DSH 会话交流网入门：查“我是谁、有哪些会话、怎么联系、状态如何、有哪些已知坑”，
  并严格区分身份四字段 sessionId / roleName / displayName / alias。
  触发词：交流网、会话网络、有哪些会话、我是谁、我的别名、displayName、alias、roleName、
  怎么联系、可达性、routable、list_agents、network_info、pitfalls、已知坑。
  内容：四字段语义与不可混用规则、查询通道与字段白名单、可达性判定、投递与会议入口、
  常见坑与失败兜底。不用于：会议流程（session-meeting）、派活判定（delegation-priority）、
  工作区 AGENTS（workspace-agents）。
---

## 0. 前置检查（可执行，先用工具再按流程）

1) **先调用 `network_info({section:'network'})`**；若返回 `network === null`（本工作区未接入交流网）⇒ 本 skill 全部流程跳过，按普通会话工作。
2) 若工具不存在/调用失败 ⇒ 视为 `network === null`，跳过联网流程（fail-open）。
3) 只有 `network !== null` 时，才继续本 skill 的后续章节。

# 交流网入门（network-intro）

> 只做“查与解释”，不改注册表、不写路由。显示名/别名是元数据，**强制策略只认 roleName**。

## 0 何时用 / 不用
- ✅ 需要知道网络里有哪些会话、自己的身份怎么表示、怎么联系某个会话、网络当前有哪些坑。
- ✗ 要改别名/注册（用 `alias_register` 工具）；要开会（`session-meeting`）；要派活（`delegation-priority`）。

## 1 身份四字段（混用 = 事故）
| 字段 | 语义 | 是否可变 | 规则 |
|---|---|---|---|
| `sessionId` | 路由主键（`session-<uuid>`） | 否 | 投递/审计用它 |
| `roleName` | **策略键**（team-hooks2 的 `denyRoles` 按角色名匹配） | **永不自动改** | 自动别名/改名不得触碰；缺失写 `(unset)`，宁可“不匹配”不“误匹配” |
| `displayName` | 展示/归因标签 | 可改（记历史） | 全局唯一；格式 `<域>-<角色>` 或任务给定名 |
| `alias` | 会话网络路由键 | 可派生/可改 | ≤16、小写 kebab；改名不动 `roleName`；旧名保留 ≥72h |

生成顺序（仅在注册/派生时用）：用户显式 > AGENTS 声明 > preset 角色名（过通用身份词过滤）> cwd 去 `_ws` > 短码。

## 2 查询通道（工具优先）
```text
network_info({ section: "all" })           # section ∈ 'all'|'sessions'|'meetings'|'pitfalls'（默认 all）
network_info({ section: "sessions" })      # 会话/别名/在线状态
pitfalls({ query: "pwsh" })                # {count, items:[{line,source}], sourceFile}；≤10 条/每条 1 行
list_agents()                              # DSH-native 子智能体树（Team 场景）
```
- `network_info` 的 `network` 段给出 `total / active / liveCount / joinedCount / dbOnlyCount / source / transport` 等概况；`sessions[]` 列出 `sessionId / alias / displayName / roleName / status / routable / live / availability / source`。
- **live-only 口径**：`sessions[]` 只包含已加入的别名 + 当前宿主进程 live 的会话；历史 DB 行不是在线证据。
- 会议：`network_info({ section: "meetings" })` 或 `meeting_digest()`；会议写入/定稿用 `meeting_*` 工具。
- **nextSkill 消费**：`network_info` / `pitfalls` / `workspace_agents_init` 返回值可能带 `nextSkill`（skill 名或 null）+ `nextReason`；非 null ⇒ 先 `skill({name: nextSkill})` 再继续。

## 3 输出与隐私（披露边界）
- 只输出上述白名单字段；**禁止** cwd 明文、会话标题原文、task subject、diagnostics、model/provider 细节、对话正文、PII。
- 序列化后二次扫描路径/密钥模式，命中替换 `[redacted]` 并说明已脱敏；拿不准就不输出。
- `network_info` 不返回 cwd；不要用别的工具拼出他人 cwd 再写进回复。

## 4 可达性（routable）与投递
- 判断在线看 `live` / `status` / `availability`；判断可投递看 `routable`。没有 `live` 证据就不要说“在线”。
- 跨会话消息用 `message-bus` 行：`message_send({ to: "<alias 或 sessionId>", subject, body })`；读取用 `message_queue` / `message_read`，确认用 `message_ack`。
- Team 内派发/通知也可用 DSH-native `send_message({ agent })`（目标为 agent/子智能体名）以及 `subagent` / `subagent_fork`。
- 严格模式下消息可能需要审批；`notFoundPolicy` 默认 `reject`（可显式 `queueUndeliverable:true` 或 `notFoundPolicy:'queue'`）。
- **delivered ≠ ACK**：投递成功只证明送达；ACK 必须有对方回复/`message_ack`/会议表态。
- 发送结果里的 `targetPermission` / `replyExpectation` 说明目标权限与回信预期；从 `danger-full-access` 发往受限会话时，对方可能无法直接回复（返回 `replyChannel` / `TARGET_CANNOT_REPLY` 提示），此时改用公告栏或会议回复。

## 5 会议入口（只给入口，细则见 session-meeting）
- 先 `meeting_digest()` 或 `network_info({section:"meetings"})` 看是否有进行中会议；要发起 ⇒ `skill({name:"session-meeting"})` 后按 `meeting_open` / `meeting_post` / `meeting_finalize` 流程。
- 会议参与者与权限由 `meeting_*` 工具校验；只有 participant 或 convener 能发言/定稿；observer 不计 quorum。

## 6 常见坑（先假设成立再验证）
| 坑 | 正确做法 |
|---|---|
| 把历史 DB 行当在线 | `network_info` 只列 live/joined；其余不算可达 |
| 把 alias 当策略键 | 策略只认 `roleName`；被 deny 时看 deny reason 的 role |
| 假设有 heartbeat/最后在线 | 以 `live` / `availability` 字段为准；不要编造最后在线时间 |
| alias 长度口径混乱 | 以工具/注册表校验为准，≤16 小写 kebab，冲突加 `-2` |
| 同名 `list_agents`（DSH-native vs 旧团队版） | 只使用 DSH-native `list_agents`；旧 team 版已退役 |
| 用 `pipe2_tool.js` / `PEERS.json` | 已退役；只用 `network_info` / `pitfalls` / `message_*` / `meeting_*` |

## 7 失败兜底
| 失败 | 处理 |
|---|---|
| `network_info` 超时/抛错 | 重试一次不同 section；仍失败用 `list_agents()` 辅助并写 `(unset)` |
| 隐私扫描命中 | 输出 `[redacted]` + 说明“已脱敏”，不重试泄露 |
| 无跨会话通道 | 只报告“无跨会话通道”，不要假装已通知 |
| 写操作被 deny | 只读查询无需写；确需落盘走 `scratch/` |

## 8 收工检查
- [ ] 报告里身份四字段齐全，未混用 alias/roleName
- [ ] 可达性结论有证据（`live` / `routable` 或消息审计字段），无“我觉得在线”
- [ ] 未输出 cwd/正文/PII
