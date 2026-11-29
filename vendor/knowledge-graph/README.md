# dsh-knowledge-graph — 智能体用的本地知识图谱

> **默认关闭（`disabled: true`）。** 这个 row 随包发布但**不挂载**，所以安装后看到
> 12 个插件项、实际只跑 11 个是**预期行为**，不是装错。
>
> **为什么保留而不是删掉**：实现已通过全部测试（56/56、`SCAFFOLD-OK` 零依赖），
> 是一份**已验证的选项**；删掉下次要用就得重写。
> **为什么关闭**：一次针对性调研显示，目标项目真正的痛点是"引用指向会腐烂"，
> 而不是"缺少关系"——图会把每条边变成需要长期维护的引用，反而扩大维护面。
> 那一层的正确做法是**符号锚点**（`path#anchor-name`），不需要图库。
>
> **重新启用的条件**（三者同时满足才值得）：
> 1. 有**第二个**项目也需要关系查询（一个项目不值得一个图库）；
> 2. 已确认问题确实是"多跳关系"而非"引用腐烂"；
> 3. 接受它与文档、结构化清单**三套事实并存**的维护成本，或已确定以它为准。
>
> 启用方式：删掉 `cordis.patch.yml` 里该 row 的 `disabled: true`，然后重新打包安装。

给 agent 一张**可写、可遍历、可检索**的图，而不是再开一个文档堆。节点、带标签的有向边、全文检索都在一个 SQLite 文件里。

## Why it exists

`agent-memory` 存的是 **键值 + 内容匹配**：能回答"我记得什么"，不能回答"它和什么相连"。
一个复杂项目（例如一个游戏的教学系统）真正要查的是**关系**：

```
容器节点控件 --exposes--> ContainerControl
容器节点控件 --alternative_to--> 图片控件
ContainerControl --documented_in--> mh3qqq9xc102
```

这类问题需要边表与多跳遍历，KV 做不到。

## Storage

- **`node:sqlite`（Node 24 内置）** —— 本包因此保持 **zero npm dependencies**：没有原生编译、没有安装步骤。
- 一个数据库文件承载多个图；`graph` 列做隔离，两个项目可共用一台机器而不会串。
- 位置：`$DSH_HOME/knowledge-graph/graph.sqlite`（默认 `~/.dsh/knowledge-graph/graph.sqlite`），
  可用环境变量 `DSH_KNOWLEDGE_GRAPH_DB` 覆盖。
- 表：`node` / `edge` / `node_fts`（FTS5）/ `meta`。

## Tools

| 工具 | 用途 |
|---|---|
| `kg_node_upsert` | 建/改节点（按 `graph+id` upsert），`props` 是合并而非覆盖 |
| `kg_edge_add` | 加一条有向带标签边；端点不存在时自动建占位节点；`props` 合并 |
| `kg_query` | 从某点向外多跳（递归 CTE），支持 `rel` 过滤、`where` 按**边 props** 过滤、`out/in/both` 方向；返回每跳经过的边的 props |
| `kg_search` | FTS5 全文检索节点（kind/name/body/props） |
| `kg_stats` | 节点/边/关系类型/所有图的数量 |
| `kg_dump` | 导出 `mermaid` 流程图源码或 `json` |

### 按边的 props 过滤

`kg_query({ start, rel, where })` 里的 `where` 是**精确匹配**的边 props 键值对，
用于回答"只走来源可信的那几条边"：

```js
kg_edge_add({ src: 'container-control', rel: 'documented_in', dst: 'doc-agents',
              props: { source: 'AGENTS.md', line: 42 } })
kg_query({ start: 'container-control', rel: 'documented_in', where: { source: 'AGENTS.md' } })
// → reached[0].edgeProps.line === 42
```

实现用 SQLite 的 `json_extract`（已实测 Node 内置版本可用），所以 props 不必是
字符串列匹配；布尔值以 1/0 存取。

### 中文检索：为什么能搜到

FTS5 的 `unicode61` 会把一整段中文当成**一个** token，导致"光标"搜不到
"屏蔽区域内光标事件穿透"。本插件在索引时把每个 CJK 字符用空格分开，查询时把
CJK 串变成**相邻 token 短语**，因此多字中文等同于子串匹配；ASCII 与 FTS5 语法
（`OR`、`-term`、引号短语）原样保留。返回的 snippet 会再拼回连续中文。

### 遍历的边界

- 深度上限 **6**，结果上限 500 条（超出时 `truncated: true`）。
- 环路按**路径**切断：同一路径上不重复访问，自引用图也能终止。
- `direction: "in"` 走反向边（`src`/`dst` 互换），`both` 取两个方向的并集。

## Example

```js
kg_node_upsert({ id: 'container-control', name: '容器节点控件', kind: 'control',
                 body: '屏蔽区域内光标事件穿透：容器节点内的点击事件不会穿透到界面外' })
kg_edge_add({ src: 'container-control', rel: 'exposes', dst: 'ContainerControl' })
kg_query({ start: 'container-control', depth: 2 })
kg_search({ text: '光标穿透' })
kg_dump({ format: 'mermaid' })
```

## Limits

- 不是向量库：没有语义相似度，只有词法（FTS5）与结构（边）检索。
- 不做实体抽取：节点与边由调用方（agent 或脚本）写入，本插件不"自动读文档建图"。
- Mermaid 导出的 `n0`/`n1` 是**本次导出内**的键，`keyMap` 给出回原 id 的映射。

## Self-test

```bash
node scripts/test-knowledge-graph.mjs   # 6 tools, 遍历/方向/过滤/FTS/环/自动建点
```
