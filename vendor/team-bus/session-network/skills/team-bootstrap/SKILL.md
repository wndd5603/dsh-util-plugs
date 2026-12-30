---
name: team-bootstrap
description: >-
  团队初始化索引：队长或队长型会话开工时先读我，再按 nextSkill 加载具体子技能。
  触发词：团队初始化、新会话开工、开工第一件事、我是谁、交流网、派活、派单、优先指派、
  开会、会议邀请、上下文归档、成员管理、工作区用途、AGENTS.md、已知坑、
  能力索引、哪些工具可调用、UI-only、人工确认、operator-only。
  内容：启动三件套（身份/坑/团队骨架）、能力索引单一入口（四类能力 + 人工确认 + 3 个易误解项，
  指向 CAPABILITY_AUDIT）、nextSkill 契约、权威边界、失败兜底。
  不用于：具体流程细节（在子技能）、项目政策原文（在 team/TEAM.md）、强制策略（在 hook）。
---

## 0. 前置检查（可执行，先用工具再按流程）

1) **先调用 `network_info({section:'network'})`**；若返回 `network === null`（本工作区未接入交流网）⇒ 本 skill 全部流程跳过，按普通会话工作。
2) 若工具不存在/调用失败 ⇒ 视为 `network === null`，跳过联网流程（fail-open）。
3) 只有 `network !== null` 时，才继续本 skill 的后续章节。

# 团队初始化索引（team-bootstrap）

> 你是团队队长时只做五件事：制定规划、更新任务板、核对纠错、决策仲裁、记录归档；
> 具体实施交给 DSH-native 子智能体或其他会话，并独立复验。本文件只回答“下一步加载谁”，不复制子技能正文，不重复项目政策。

## 0 何时用 / 不用
- ✅ 会话或新项目第一次做团队动作；收到 `nextSkill: "team-bootstrap"` 或“先读 init skill”提示。
- ✗ 单会话简单改动、纯问答、只需一次只读查询（直接调工具）。

## 1 启动三件套（≤60 秒；每项失败都直接跳过，不阻塞主任务）
1. `network_info()` → 身份四字段与网络概况；字段缺失写 `(unset)`，不猜。
2. `pitfalls()` → `{count, items:[{line,source}], sourceFile}`（≤10 条/每条 1 行）；返回 `nextSkill` 非 null 先加载；无此工具则继续。
3. 核对团队现场：`list_agents()` 看 DSH-native 子智能体；若存在 `team/members/<roleName 或 alias>/AGENTS.md` 则读取。
   **没有 `team_init` / `team_members_check`，也不自动生成 `team/` 目录**；团队身份由 DSH-native agent/session/team 注册表负责。
4. 项目无 `team/` ⇒ 跳过团队初始化，不生成任何文件。

## 2 能力索引（单一入口：四类 + 3 个易误解项）

> 本 skill 是团队能力的**单一入口**；逐项清单见 `CAPABILITY_AUDIT.md`。
> 先判断“四类 + 人工确认属性”，再选 `nextSkill`；**文档存在 ≠ 模型可调用**。

### 2.1 四类能力

| 类别 | 含义 | 代表能力 | 模型怎么用 |
|---|---|---|---|
| **可调用** | 当前工具集/会话里有工具或 skill | `context_guard_status`、`team_hooks_status`、`context_usage`、`message_*`、`network_info`、`pitfalls`、`bulletin_board_*`、`bulletin_task_*`、`bulletin_digest`、`memory_*`、`kg_*`、`apartment_*`、`collaboration_recall`、`meeting_*`、`workbench_status`、`artifact_manifest`、`auto_backup_*`、`restart_status`；skills：`team-bootstrap`、`network-intro`、`session-meeting`、`delegation-priority`、`workspace-agents`、`context-usage`、`prompt-forge` | 直接调用工具 / 用 `skill` 加载；先看 `nextSkill` 契约（§3） |
| **条件可调用** | 依赖预设、配置开关、会话工具集或人工前置 | `message_purge`、`message_route_register`、`alias_register`、`workspace_agents_init`、`memory_forget`、Web 记忆 reveal/forget、`restart_dsh` step2、`prompt_forge_verify_*`（S6 门禁）、`kg_graph_drop` | 先满足条件再调用；不满足就说明缺什么，不硬试 |
| **UI-only** | 只有浏览器/插件管理器界面，模型无 DOM | 官方 Plugins 页（原自研 `plugin-console` 已删除）；协作网络（消息、任务、记忆、重启等页面）；host-relaunch Web 确认面板；原生设置表单 | **不要找同名工具**；告诉用户去界面操作，或改用官方 `plugin_manager` 工具 |
| **自动 hook** | 策略/注入在宿主事件上自动运行，模型不能主动触发 | `[ctx %]` 每轮注入、`[context-meter]` 阈值提醒、archive 归档提醒、roleWritePolicy、delegation advisor、writeGate（默认 off）、problemLoop（默认 off）、auto-backup 写前备份、restart kill 围栏 | 只能观察状态/按提示行动；开关需人工改配置 |

**横切属性：人工确认 / operator-only**（不属于第五类，是上述能力的权限属性）：

| 能力 | 人工/operator 要求 |
|---|---|
| `message_purge` | `allowPurge:true` + 操作员/用户给出 `confirm:"PURGE"`；破坏性，模型不得自行永久删除 |
| `message_route_register` | 默认 `allowRouteRegister:false`；需 operator 配置启用后才存在 |
| `alias_register` | 改别名→会话路由；建议人工/会议确认后使用，支持 dryRun |
| `memory_forget` | `allowForget:true`（默认 false）+ operator 策略 + `confirm:"FORGET"`；优先用 `memory_supersede` |
| Web 记忆 reveal / forget | `webUi.allowMemoryReveal:false` / `webUi.allowMemoryForget:false` 默认关闭；逐条确认并写无正文审计 |
| `workspace_agents_init` | 首次写工作区前询问用途；不覆盖已有 AGENTS.md；无 host-cwd 回退 |
| `kg_graph_drop` | 清空整图需 `confirm:true`；优先用 `kg_node_delete`/`kg_edge_delete` |
| `restart_dsh` step2 | 真实重启需 token + PID 后缀 + `allowRealRestart:true` + 人工/author 授权；默认拒绝 |
| `prompt-forge` S6 | 必须由空上下文子智能体独立验证并记录；模型不能替代该门禁 |

完整边界见 `OPERATOR_ONLY_BOUNDARIES.md`。

### 2.2 三个最容易误判的项（先记住）

1. **插件管理是官方界面 + 官方工具**：DSH 0.4.x 的官方 Plugins 页与 `plugin_manager` 工具负责插件启停/安装/配置；原自研 plugin-console 已删除。模型可以调用 `plugin_manager`，但不能点界面。
2. **真实重启是人工闸门**：`restart_dsh` 第一步只做只读预检；第二步需要 token + PID 后缀，且 `allowRealRestart:false`（默认）时真实 confirm 会被拒绝。只有 operator 显式放开后才可能成功。
3. **writeGate / problemLoop 默认 off**：`team_hooks_status` 能看到它们的状态，但模型不能开启/触发；开启/灰度是人工配置 + 授权流程。

### 2.3 nextSkill 路由（按情境选一个加载，不要一次全开）

| 情境 | nextSkill | 产出 / 验收 |
|---|---|---|
| 不知道“我是谁 / 有哪些会话 / 怎么联系 / 哪些已知坑” | `network-intro` | 身份四字段 + 可达性 + 隐私边界 |
| 要开会、发会议邀请、表决、定稿、写纪要 | `session-meeting` | 议题分诊 + `meeting_*` 流程 + FINAL/action |
| 收到任务，先判断自己干还是派、怎么拆 | `delegation-priority` | 六栏任务包 + shadow 判定记录 |
| 工作区没有 AGENTS.md，且马上要首次写项目文件 | `workspace-agents` | 一次询问 → 最小 AGENTS.md（不覆盖已有） |
| 需要上下文占用/压缩纪律 | `context-usage` | 何时测占用、何时建议 /compact |
| 提示词迭代（prompt-forge） | `prompt-forge` | S0–S7 阶段与 S6 独立验证门禁 |

> 工具由 profile 级全局 row 提供，**不依赖预设**；预设只影响 persona/instructions。不要为了拿工具而切换预设。

## 3 nextSkill 契约（工具与 skill 的接口）
- 可能返回 `nextSkill`/`nextReason` 的工具：`network_info`、`pitfalls`、`workspace_agents_init`；`nextSkill` ∈ 上述 skill 名之一或 null。
- `nextSkill` 非 null ⇒ **先** `skill({name: nextSkill})` 再继续；null/缺省 ⇒ 按本索引表选。
- 工具提示与索引表冲突 ⇒ 以工具 `nextSkill` 为准；该 skill 不存在 ⇒ 回索引表；仍不存在 ⇒ 记一行 audit 后继续（fail-open）。
- 返回 `unknown or no longer available` 时不要重试同名；直接按索引表执行并在结果里注明“skill 不可用：<名>”。
- skill 名必须与目录名一致，只用 kebab-case（如 `session-meeting`）。

## 4 权威边界（冲突裁决；不在此重写规则）
- **DSH-native agent / session / team 身份是权威**；`network_info` 提供会话网络的只读视图；项目政策在 `team/TEAM.md`（若存在）；操作程序：本 skill 家族；强制策略：hook（roleWritePolicy 等）。
- `pipe2_*`、`PEERS.json`、`team_sessions`、`team_audit`、`team_init`、`team_members_check`、`spawn_teammate` 均已退役；历史数据只读保留，不要在新流程中引用。
- skill 与 `team/TEAM.md` 冲突 ⇒ 以 TEAM.md 为准，并报告“skill 需更新”；与 hook deny 冲突 ⇒ 按 deny 提示改路径（scratch/ 或交有权限成员），**不绕过**。

## 5 失败兜底（任何一步失败都不阻断主任务）
| 失败 | 处理 |
|---|---|
| skill/工具缺失 | 跳过该能力，继续主任务；结果中注“能力不可用：<名>” |
| `network_info` 抛错/超时 | 用 `list_agents()` / `network_info` 其他 section 重试一次；仍失败写 `(unset)` |
| 写入被 deny | 改 `<项目>/scratch/` 或交有写权限成员 |
| headless / 无交互通道 | 不发起 AGENTS 询问、不等待用户（见 `workspace-agents`） |

## 6 收工检查
- [ ] 团队动作产出都有路径；委派有回报；关键结论自己独立复跑过
- [ ] 未完成项写清；本次决议/快照/纪要已落盘
- [ ] 没有把“已派 / 已读 / 做完了”写成未实际发生的事
