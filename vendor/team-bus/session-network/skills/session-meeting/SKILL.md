---
name: session-meeting
description: >-
  跨会话会议固定流程：多个 DSH 会话对同一议题表态、表决、定稿、复盘时召回。
  触发词：开会、会议邀请、请表态、议程、表决、定稿、纪要、FINAL、ACK、缺席、复盘、
  要不要开会、会议规模、任务分诊、复杂度、quorum、多方会商、跨会话决策、dedupeKey、会议纪要模板。
  内容：先做任务复杂度分诊（T0–T3）；发起/主持/记录/旁证角色；R1 立场→R2 收敛→R3 定稿；
  meeting_open/post/collect/finalize/action_update/digest 工具流程；dedupeKey 幂等；deadline 与
  缺席/不可达；FINAL 决策与 action 记录。
  不用于：单人派活、纯通知、单会话内部讨论。
---

## 0. 前置检查（可执行，先用工具再按流程）

1) **先调用 `network_info({section:'network'})`**；若返回 `network === null`（本工作区未接入交流网）⇒ 本 skill 全部流程跳过，按普通会话工作。
2) 若工具不存在/调用失败 ⇒ 视为 `network === null`，跳过联网流程（fail-open）。
3) 只有 `network !== null` 时，才继续本 skill 的后续章节。

# 会话间会议固定流程（session-meeting）

> 只有发起/主持方需要加载本 skill；参与方靠邀请消息自包含格式与通道。
> 会议不能代替门禁：结论必须跑命令证明，不能“大家觉得没问题”。
> 会议状态与发言由 `meeting_*` 工具持久化（团队注册表 + per-meeting 侧车）；**不要**再使用已退役的 `pipe2_*` 文件通道或手写 `docs/meetings/` 作为权威。

## 0 开工前确认（缺一即停）
1. 能力探测：`meeting_open`、`meeting_post`、`meeting_collect`、`meeting_finalize`、`meeting_action_update`、`meeting_digest` 工具可用；全无 ⇒ **停下来报告“无会议工具”**。
2. 查进行中会议：`meeting_digest()`（活跃且临近/超过 deadline，或有 pending action 的会议）与 `network_info({ section: "meetings" })`。
3. 解析参与方：用 `network_info({ section: "sessions" })` 与 `list_agents()` 核对在线/可投递；`sessionId` 或已注册 alias 才能作为参与者。
4. 明确 deadline（ISO-8601，带时区）与议题；缺一不发起。
5. 返回 `nextSkill` 非 null ⇒ 先 `skill({name: nextSkill})`。

## 0.5 任务分诊：复杂度 → 是否开会（T0–T3）

> 先做本分诊，再决定是否进入 §1 的会议流程。
> 判断核心：**是否需要多个有决策权的人共同承诺？** 只需要执行、通知或单向同步，就不开会。

### 0.5.1 复杂度信号
先写清：任务目标、验收标准、deadline、当前 owner、已有关键结论/证据。按 6 个信号各打 0/1/2 分（S=合计）：

| 信号 | 0 分 | 1 分 | 2 分 |
|---|---|---|---|
| 跨域范围 | 单文件/单模块 | 同 owner 多模块 | 跨 owner / 跨会话 / 跨仓库 |
| 证据量/不确定性 | 已有可复现证据 | 需汇总多份证据或口径不一 | 关键证据冲突/缺失且代价高 |
| 不可逆性 | 可回滚、局部 | 共享分支/配置、需协调 | 发布/迁移/删除/不可逆外部动作 |
| 冲突 | 无已知分歧 | 潜在分歧 | 明确对立/有 veto 方 |
| 时间窗 | 可异步、按天推进 | 24h 内要决定 | 小时级阻塞/事故窗口 |
| 参与方数量 | 1 个 owner | 2–3 个同团队角色 | 4+ 或跨会话 |

- `S <= 2` ⇒ **T0**；`S = 3–4` ⇒ **T1**；`S = 5–6` ⇒ **T2**；`S >= 7` ⇒ **T3**。
- **硬覆盖**：跨会话参与或跨 owner 的不可逆决策 ⇒ 至少 **T2**；不可逆=2 且冲突>=1 ⇒ 至少 T2，涉及多会话/发布 → T3；用户明确要求“开会/纪要/表决” ⇒ 至少 T2。
- T0/T1/T2/T3 是**决策成本**分级，不是任务重要性分级。

### 0.5.2 决策树
```text
network 不可用 / 无会议工具 → 不进入会议流程，普通会话工作
network 可用
  ├─ T0 单 agent 可完成 → 不开会；执行 + 验证 + 一条状态消息
  ├─ T1 一个 owner 能定验收 → 不开会；任务板/消息写清目标、接口、验收、deadline
  ├─ T2 需要多方评审/选择/承诺 → 开会：2–3 个决策参与者；R1 立场 → R2 方案 → R3 定稿
  ├─ T3 跨会话/不可逆/高冲突/明确纪要 → 开会：2–N 决策参与者；完整 R1/R2/R3 + FINAL + action
  └─ 不能写成 1–3 个可判定问题 → 不开会；先补证据/跑门禁
```
- **纯信息同步/通知** ⇒ 一条结构化消息；需要留证时用 `message_send` 或公告栏，不占会议轮次。
- **已有明确 owner 且决定可逆** ⇒ 先执行，事后同步。
- 不确定是否升级时，先选低一级并写明“升级条件”；不得默认开最大会。

### 0.5.3 规模、角色、quorum
| 级别 | 决策参与者 | 最小 quorum |
|---|---|---|
| T2 | 2–3 人：convener + 1–2 个领域/证据/执行 owner | convener + ≥1 participant |
| T3 | 2–N 人：convener + 各决策域 owner + 必要 veto/verify | convener + ≥2 participant，且 veto owner 在场或书面授权 |

- 邀请谁：按“谁能做决定 / 谁持有反证 / 谁执行 / 谁有 veto”选。
- 角色：convener（定议程/deadline/汇总）、participant（有决策权或证据责任）、scribe（默认 convener，负责定稿记录）、verify/observer（只读旁证，observer 不计 quorum）。
- **quorum 不满足**：不启动 R1，不写 FINAL；先补人或降级为 T1，并在消息里写明缺谁。
- 缺席、不可达、未回复都**不折算同意**。

### 0.5.4 开会前信息整理（缺一即停）
1. **1–3 个可判定问题**：问题 / 选项 / 判定标准 / 证据或反证方法。
2. **材料与证据**：相对路径 + `file:line` / 命令输出摘要；不把大文件粘进邀请。
3. **deadline**：ISO-8601 UTC 存储 + 本地时区显示；写明各轮 deadline。
4. **通道**：会议工具内的 `meeting_post` 与消息通知；写清回投格式、字数、dedupeKey。
5. **参与方/quorum/角色**：写明谁不参与也不影响 quorum，谁缺席会阻塞。
6. **既有决议**：先 `meeting_digest()` / `meeting_collect` 查旧 FINAL、OPEN 项与 action，避免重复会议。

任一项填不出 ⇒ 回到 T0/T1 或先补证据；**不要先发会议邀请再补议程**。

## 1 何时用 / 不用
- ✅ 多会话对同一议题表态/表决/定稿；跨域决策；冲突裁决；复盘；用户点名“开会/纪要”。
- ✗ 单人派活（直接 `subagent`/`send_message`）；纯通知；议题不可判定（先收敛成 1–3 个问题）；需要先跑门禁的问题。

## 2 角色与写权限
| 角色 | 谁 | 必须做 | 禁止 |
|---|---|---|---|
| 发起/主持 convener | 你 | 定 meetingId/议程/deadline；发言与汇总；收敛；定稿 | 替人表态；把未回复写成同意 |
| 参与方 participant | 被召集会 | 一轮一次四段；对定稿 ACK 或提异议 | 沉默；超字数；只表态无依据 |
| 记录 scribe | 默认=发起人 | 用 `meeting_finalize` 写决策/action；核对结果 | 美化发言；删反对意见 |
| 旁证 verify/observer | 只读方 | 复核证据与 FINAL；必要时由 convener 记录意见 | 改实现；越权写公共文件 |

> `meeting_post` / `meeting_finalize` 只接受已注册的 participant 或 convener；legacy alias convener 需先以相同 `meetingId` 调用一次幂等的 `meeting_open` 认领会议。`meeting_finalize` 之后 `meeting_post` 关闭，但 `meeting_action_update` 仍可关闭 action。

## 3 meetingId 与会议状态
- `meetingId` 建议 `<PFX>-<YYYYMMDD>[-R<N>]`（如 `SN-20261230-R1`）；一旦用于发言/定稿就保持稳定。
- 状态由工具维护：open / R1 / R2 / finalized（以及 cancelled）；`meeting_digest` 只列活跃且临近/过期 deadline 的会议、以及仍有 pending action 的非取消会议。
- 消息按 round 归类：`R1`（立场）、`R2`（收敛/选项）、`R3`（定稿前表态）、`notes`（补充）；`meeting_collect({meetingId, round?})` 可按轮次读取。

## 4 轮次与决议状态
| 轮 | 输入 | 产出 | 退出判据 |
|---|---|---|---|
| R1 立场 | 议题+材料 | 每人一条四段发言（`meeting_post({round:"R1"})`） | 每人一条，或已记录缺席/不可达 |
| R2 收敛 | R1 立场 | 2–3 个可选项与各人赞成/反对/条件 | 每人对每选项有理由 |
| R3 定稿 | R2 结果 | `FINAL`（`meeting_finalize`）+ actions | 全员 ACK，或缺席/不可达已记录且条目降级 `OPEN` |

决议状态：`AGREED`（全员 ACK/明确赞成）、`CONDITIONAL`（条件转为 action）、`OPEN`（写卡点/谁查/何时回）、`ESCALATED`（待作者，列选项与各方立场）。未 ACK 条目只算提案；缺席 ≠ 默认同意。

## 5 发言格式（强制四段）
```text
【结论】一句话立场（能判真假）
【依据】文件:行号 / 命令+输出摘要 / 实测数字
【分歧】与已有结论的冲突（无则“无”）
【建议】谁 / 做什么 / 何时 / 怎么验
```
不合格（发起方应退回）：缺段；只有结论无依据；正文超预算（默认 ≤400 汉字，不含 `文件:行号`/代码块/表格）；依据是未核实转述。

## 6 工具流程（可复制）
1. **发起（R1）**：
   ```text
   meeting_open({
     meetingId: "SN-20261230-R1",
     title: "<议题一句话>",
     participants: ["<alias 或 sessionId>", "..."],
     subject: "会议邀请：<议题>（R1 请按四段格式）",
     body: "<R1 议程与立场>",
     round: "R1",
     deadline: "2026-12-30T15:00:00+08:00",
     dedupeKey: "SN-20261230-R1|open"
   })
   ```
   `meetingId`/`dedupeKey` 幂等：重复调用返回同一会议/消息。
2. **逐轮发言**：
   ```text
   meeting_post({
     meetingId: "SN-20261230-R1",
     round: "R2",
     subject: "请表态：R2 方案选择",
     body: "<四段格式，首行写 meetingId/round>",
     to: "<可选，默认全体参与者>",
     dedupeKey: "SN-20261230-R1|R2|<from>|sha256:<body>"
   })
   ```
   每轮 prompt 中提醒参与者使用四段格式；R2/R3 的 subject 标明“请按四段格式”。
3. **收集**：`meeting_collect({ meetingId })`，或 `round:"R1"` 过滤；核对 participant、每轮消息、decisions/actions。
4. **定稿**：`meeting_finalize({ meetingId, body })`。body 为 JSON（推荐）或 Markdown；解析后的 decisions/actions 会出现在 `meeting_collect` 与 `meeting_digest`。示例见 §7。
5. **行动项维护**：`meeting_action_update({ meetingId, actionId:"A1", status:"pending|completed|closed|cancelled", owner?, due? })`；pending action 会持续出现在 `meeting_digest` 直到关闭。
6. **复盘**：`meeting_collect` 读取定稿与 actions；需要补充记录时用 `meeting_post({round:"notes"})`（finalized 后 post 关闭，改用 action 更新）。

## 7 定稿 body 模板
JSON（推荐，`decisions` / `actions` 可被精确解析）：
```json
{
  "summary": "一句话结论与适用边界",
  "decisions": [
    { "id": "D1", "text": "采用方案 A（含推翻条件：若 X 不成立则回滚）", "owner": "<owner>" },
    { "id": "D2", "text": "待定项（OPEN）：<卡点>/<谁查>/<何时回>" }
  ],
  "actions": [
    { "id": "A1", "text": "实现并跑验证 <命令>", "owner": "<owner>", "status": "pending" }
  ]
}
```
Markdown（工具也接受；`## 决策` / `## 行动` 两节，每行一条）：
```markdown
## 决策
- D1：采用方案 A（推翻条件：若 X 不成立则回滚）
- D2：待定（OPEN）：<卡点>/<谁查>/<何时回>

## 行动
- A1：实现并跑验证 <命令>（owner: <owner>）
```
- 每条 `AGREED/CONDITIONAL` 必须有在场的 ACK + 依据 + 推翻条件 + 反证方法；缺一不得标 `AGREED`。
- 缺席/未回复的条目写成 `OPEN`/`CONDITIONAL` 并在正文说明“实施前再确认”；不能写“一致通过”。
- `meeting_finalize` 幂等；重复调用返回 `alreadyFinalized:true`。定稿后若需修正，由 convener/participant 用新 action 或后续会议记录，不篡改既有发言。

## 8 deadline、缺席与证据
- deadline 一律 ISO-8601 带时区；`meeting_digest({ now? })` 用来检查即将到期/已过期会议与 pending actions。
- 缺席判定前取证并写进发言/定稿：会议消息中的投递与已读状态（`message_queue`/`message_read`/`message_routes` 的工具结果）、`lastDeliveredAt`、`lastAckAt/unread`、`live`/`availability`、deadline、提醒记录。
- 三态：不可达（无 live/routable，**不计缺席**）；已读未回（单独记录，不等同反对）；缺席（可投递且超 deadline 未回）。
- 超时前先发 1 次带 deadline 的提醒（每人每轮 ≤2 次）；缺席不阻塞定稿，但相关条目降级 `OPEN`。
- **delivered/read ≠ ACK**：ACK 必须是对方回复、四段立场或明确确认。

## 9 投递与幂等
- 会议内：`meeting_open` / `meeting_post` 负责写入并通知参与者（`to` 默认全体参与者）。
- 会外提醒：用 `message_send`（跨会话）或 DSH-native `send_message({agent})`；subject 含「会议邀请 / 请表态 / 四段格式」便于对方识别。
- 幂等键：`meeting_open` 传稳定 `dedupeKey`；`meeting_post` 用 `<meetingId>|<round>|<from>|<to>|sha256(<body>)`；`meeting_finalize` 对同一会议幂等。
- 不要重复投递同一内容；发送前用 `meeting_collect` 查已有轮次消息。
- `meeting_digest` 是只读召回；不会自动催办，需要时自行用消息提醒并记录。

## 10 FINAL 记录应包含（写入 body 或 `summary`）
- 会议元信息：meetingId、标题、日期/时区、convener/participants、缺席/不可达名单。
- 决策表：每条含状态（AGREED/CONDITIONAL/OPEN/ESCALATED）、ACK 谁/何时、依据、推翻条件、反证方法。
- 证据表：断言 / 证据（file:line 或命令输出）/ 采集人 / 时间 / 可复现。
- 分歧表：原样保留反对意见与理由；处理/再议。
- 行动表：动作 / 负责人 / deadline（含时区）/ 验收 / 依赖；定稿后由 `meeting_action_update` 维护状态。

## 11 收工检查清单
- [ ] 每个议题可判定，deadline 带时区，参与方/quorum 明确
- [ ] 每轮发言有 `meetingId` + `round` + 四段内容；无重复投递
- [ ] 每人状态 ∈ {已回, 已读未回, 缺席, 不可达} 且有证据
- [ ] `meeting_finalize` 已执行；`meeting_collect` 可见 decisions/actions；未回复条目为 OPEN/CONDITIONAL
- [ ] pending action 有明确 owner/due，必要时用 `meeting_action_update` 关闭
- [ ] 缺席者已通知；未决项与风险写清

## 12 反模式
- 把派活/通知叫“开会”；开完没结论；只写结论不写分歧；用“未回复”推断“反对”。
- 邀请不写格式/通道；同内容重复投递；绕过 `meeting_*` 手写文件当权威。
- 未做分诊就拉全会；定稿后偷改既有发言；纪要写绝对路径/密钥；把 delivered 当 ACK。
