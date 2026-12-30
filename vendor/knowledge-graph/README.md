# dsh-knowledge-graph — 智能体用的本地知识图谱

> **它最先解决的是"漏"，不是"关系"编排。**
> 用关键词 grep 检索知识，失败模式是**假阴性**：词选得不对，重要信息就静默漏掉，
> 而人不会知道漏了什么。这一层给出三件 grep 做不到的事：
> 1. **词法召回**：FTS5 全文索引，不是子串匹配；中文按字分词，搜"光标"能命中"屏蔽区域内光标事件穿透"。
> 2. **同义召回**：别名表把一组说法绑到同一个概念，搜其中一个名字即命中整组；
>    返回里会列出本次用了哪些写法，所以"搜不到"是可解释的。
> 3. **结构召回**：节点之间可有带标签的边，走到相邻实体时不必再猜关键词。
>
> 关系编排是它的第二个用途，**不是**它的卖点：真要回答"这条规则由哪个门禁守着"，
> 边表比 grep 强；但如果真正的问题是"引用指向会腐烂"，该做的是符号锚点
> （`path#anchor-name`），不是图。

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
| `kg_search` | FTS5 全文检索节点（kind/name/body/props）；**默认走别名扩展**（`includeWeak` 才带上弱别名）；返回 `total`（命中总数）与 `returned`（本页条数） |
| `kg_alias_upsert` | 教会图谱"几种说法是同一个概念"；`weakAliases` 存下来但默认不参与扩展；`replace: true` 整组替换 |
| `kg_alias_list` | 列出别名组（强/弱分列），用于审计"这次搜索会扩展成什么" |
| `kg_alias_remove` | 删除整组或组内单个写法 |
| `kg_node_delete` | 删节点及**所有触碰它的边**（图是派生索引，必须能删掉重建） |
| `kg_edge_delete` | 按 `src+rel+dst` 删一条，或只给 `rel` 删一类；只给 `src` 会拒绝（会误删无关边） |
| `kg_graph_drop` | 整图清空（节点/边/别名），必须 `confirm: true` |
| `kg_stats` | 节点/边/关系类型/别名组/所有图的数量 |
| `kg_dump` | 导出 `mermaid` 流程图源码或 `json` |

### 强别名 vs 弱别名（治"召回噪声"）

一个写法可能同时指向几个概念（「坑」既是种植坑也是踩坑），这种叫**弱别名**：
它照样存进库（不丢信息），但**默认不参与扩展**，否则搜一个词会被另一个概念的记录淹没。

```
kg_alias_upsert({ canonical: '踩坑', aliases: ['失误'], weakAliases: ['坑'] })
kg_search({ text: '踩坑' })                  → expanded[0].weakExcluded: ['坑']   ← 明确告知"我扣下了什么"
kg_search({ text: '踩坑', includeWeak: true }) → 弱别名一并参与
```

★ 被扣下的词会出现在返回里，而不是静默消失——"少给了什么"必须可见，否则又是一次静默漏检。

★ `weakExcluded` 是 **used 的补集**，不是"所有弱别名"：同一个词可能在甲组是弱、在乙组是
正经名字（如「门禁」既属 `preflight` 的弱别名，又是 `门禁` 组的 canonical）。若按
"所有弱别名"上报，就会出现**同一个词既在被搜索、又被声明已排除**的自相矛盾。
这个问题是真实数据暴露的，测试里保留了它（`test-knowledge-graph.mjs` 的"门禁"用例）。

### 别名扩展：治"搜不到"

```
kg_alias_upsert({ canonical: '种植坑', aliases: ['空坑', '坑', 'slot'] })
kg_search({ text: '种植坑' })
→ 返回 expanded: [{ term:'种植坑', canonicals:['种植坑'], aliases:['slot','空坑','坑','种植坑'] }]
```

规则（每条都有测试）：

- **只扩展一跳**：不递归，避免「坑 ↔ 种植坑」互相触发。
- **一词多组**可以表达：「树」同时属于"防御树"与"繁殖树"，扩展时两组全带上，
  返回里的 `canonicals` 会显示它属于几组——**歧义是可见的，不是被悄悄取第一个**。
- **`expand: false`** 可关闭扩展，做精确查询。
- **运算符查询不扩展**：含 `OR`/`-term`/引号/括号时按原语义执行，并返回
  `expansionSkipped: "operator-query"`——改变调用者明确写出的布尔结构是更坏的错误。
- 别名存在图数据库里（不是外挂文件），因此跟图同生命周期；`kg_stats` 给出组数与词数。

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

## Bulk import

Two helper scripts import through the row's own tools, so validation matches what an agent gets:

```bash
node scripts/import-graph.mjs <graph.json> [--graph default] [--dry-run]
node scripts/import-aliases.mjs <aliases.json> [--graph default] [--include-weak] [--dry-run]
```

`graph.json` is `{ nodes: [{id, kind?, name?, body?, props?}], edges: [{src, rel, dst, props?}] }`; an edge whose endpoint is absent from `nodes` is reported before import. `aliases.json` supplies alias groups; the script reports which surface forms expansion used and the FTS5 expression it produced.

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
node scripts/test-knowledge-graph.mjs   # traversal, edge props, FTS, CJK, alias expansion, weak forms, deletes, weakExcluded
```
