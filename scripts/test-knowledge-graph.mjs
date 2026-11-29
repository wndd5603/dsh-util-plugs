// Smoke test for the knowledge-graph row: a fake ctx with a tools registry,
// a temp database, then the six tools exercised the way an agent would use them.
import { rmSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const dir = mkdtempSync(join(tmpdir(), 'kg-smoke-'))
process.env.DSH_KNOWLEDGE_GRAPH_DB = join(dir, 'graph.sqlite')

const mod = await import('../vendor/knowledge-graph/index.js')
const tools = new Map()
const disposers = []
const ctx = {
  tools: { register: descriptor => tools.set(descriptor.name, descriptor) },
  // Capture the disposer: the SQLite handle must be closed before the temp
  // directory can be removed on Windows.
  effect: fn => { disposers.push(fn) },
}
mod.apply(ctx, { graph: 'smoke' })

const call = (name, args) => tools.get(name).execute(args, {})

assert.deepEqual([...tools.keys()].sort(), ['kg_alias_list', 'kg_alias_remove', 'kg_alias_upsert', 'kg_dump', 'kg_edge_add', 'kg_edge_delete', 'kg_graph_drop', 'kg_node_delete', 'kg_node_upsert', 'kg_query', 'kg_search', 'kg_stats'])

// Graph: container-control --has_toggle--> cursor-passthrough? Use a realistic slice.
call('kg_node_upsert', { id: 'container-control', name: '容器节点控件', kind: 'control', body: '屏蔽区域内光标事件穿透：容器节点内的点击事件不会穿透到界面外' })
call('kg_node_upsert', { id: 'image-control', name: '图片控件', kind: 'control' })
call('kg_node_upsert', { id: 'ContainerControl', name: 'ContainerControl API', kind: 'api', body: '容器节点控件关联的脚本接口' })
call('kg_edge_add', { src: 'container-control', rel: 'exposes', dst: 'ContainerControl' })
call('kg_edge_add', { src: 'container-control', rel: 'alternative_to', dst: 'image-control' })
call('kg_edge_add', { src: 'ContainerControl', rel: 'documented_in', dst: 'mh3qqq9xc102' })

const updated = call('kg_node_upsert', { id: 'container-control', props: { passthrough: false } })
assert.equal(updated.created, false)
assert.equal(updated.name, '容器节点控件', 'omitted name must be preserved')

const oneHop = call('kg_query', { start: 'container-control', depth: 1 })
const twoHop = call('kg_query', { start: 'container-control', depth: 2 })
assert.equal(oneHop.reached.length, 2, 'one hop reaches exactly the two direct neighbours')
assert.deepEqual(twoHop.reached.map(r => r.id).sort(), ['ContainerControl', 'image-control', 'mh3qqq9xc102'])
const backward = call('kg_query', { start: 'mh3qqq9xc102', depth: 1, direction: 'in' })
assert.deepEqual(backward.reached.map(r => r.id), ['ContainerControl'], 'incoming direction walks the reverse edge')
const filtered = call('kg_query', { start: 'container-control', depth: 2, rel: 'exposes' })
assert.deepEqual(filtered.reached.map(r => r.id), ['ContainerControl'])

const hits = call('kg_search', { text: '鼠标 OR 光标 OR 穿透' })
assert.ok(hits.results.length >= 1, 'FTS5 tokenises the Chinese body into searchable terms')
assert.equal(hits.results[0].id, 'container-control')

const stats = call('kg_stats', {})
assert.equal(stats.nodes, 4)
assert.equal(stats.edges, 3)
assert.equal(stats.relations.exposes, 1)

const mermaid = call('kg_dump', { format: 'mermaid' })
assert.ok(mermaid.mermaid.startsWith('flowchart TD'))
assert.equal(mermaid.edges, 3)
const json = call('kg_dump', { format: 'json' })
assert.equal(json.nodes.length, 4)

// A cycle must terminate instead of walking forever.
call('kg_edge_add', { src: 'mh3qqq9xc102', rel: 'references', dst: 'container-control' })
const cyclic = call('kg_query', { start: 'container-control', depth: 6 })
assert.ok(cyclic.reached.length < 20, 'cycle cut by path check')

// Edge to an unknown node auto-creates it.
const auto = call('kg_edge_add', { src: 'container-control', rel: 'tested_by', dst: 'probe-2026' })
assert.deepEqual(auto.createdNodes, ['probe-2026'])

// Edge props: filter traversal by them and read them back on reached nodes.
call('kg_edge_add', { src: 'container-control', rel: 'documented_in', dst: 'doc-agents', props: { source: 'AGENTS.md', line: 42 } })
call('kg_edge_add', { src: 'container-control', rel: 'documented_in', dst: 'doc-readme', props: { source: 'README.md' } })
const fromAgents = call('kg_query', { start: 'container-control', depth: 1, rel: 'documented_in', where: { source: 'AGENTS.md' } })
assert.deepEqual(fromAgents.reached.map(r => r.id), ['doc-agents'], 'where filters edges by prop value')
assert.equal(fromAgents.reached[0].edgeProps.line, 42, 'reached nodes carry the traversed edge props')
const anySource = call('kg_query', { start: 'container-control', depth: 1, rel: 'documented_in' })
assert.equal(anySource.reached.length, 2, 'without where both documented_in edges are walked')

// --- alias expansion: the recall problem grep cannot solve --------------------
// A node only ever says "空坑"; the reader asks for "种植坑". Without expansion the
// search misses it entirely, which is exactly the failure the row exists to fix.
call('kg_node_upsert', { id: 'slot-basic', kind: 'mechanism', name: '空坑种植', body: '空坑只能种一株，收获后重新变空' })
const literal = call('kg_search', { text: '种植坑', expand: false })
assert.equal(literal.results.length, 0, 'without expansion the synonym is invisible')

call('kg_alias_upsert', { canonical: '种植坑', aliases: ['空坑', '坑', 'slot'] })
const expanded = call('kg_search', { text: '种植坑' })
assert.ok(expanded.results.some(r => r.id === 'slot-basic'), 'expansion reaches the node that only says 空坑')
assert.equal(expanded.expanded.length, 1)
assert.deepEqual(expanded.expanded[0].canonicals, ['种植坑'])
assert.ok(expanded.expanded[0].aliases.includes('空坑'), 'response names the surface forms it used')

// One surface form in two concepts must keep both meanings.
call('kg_alias_upsert', { canonical: '防御树', aliases: ['树', 'turretTree'] })
call('kg_alias_upsert', { canonical: '繁殖树', aliases: ['树', 'breedingTree'] })
const shared = call('kg_search', { text: '树' })
assert.deepEqual(shared.expanded[0].canonicals.sort(), ['繁殖树', '防御树'], 'a shared surface form expands to both concepts')

// Expansion is one hop: 坑 -> 种植坑, never onwards into 种植坑's own neighbours.
const groups = call('kg_alias_list', {})
assert.equal(groups.count, 3)
assert.deepEqual(groups.items.find(g => g.canonical === '种植坑').terms.sort(), ['slot', '空坑', '坑', '种植坑'].sort())

// Operator queries keep their own semantics instead of being rewritten.
const operatorQuery = call('kg_search', { text: '空坑 OR 种植' })
assert.equal(operatorQuery.expansionSkipped, 'operator-query')
assert.deepEqual(operatorQuery.expanded, [])

// replace=true drops the old group instead of merging into it.
call('kg_alias_upsert', { canonical: '种植坑', aliases: ['slot'], replace: true })
assert.deepEqual(call('kg_alias_list', { canonical: '种植坑' }).items[0].terms.sort(), ['slot', '种植坑'].sort())
const removed = call('kg_alias_remove', { canonical: '繁殖树' })
assert.ok(removed.removed >= 2)
assert.equal(call('kg_stats', {}).aliasGroups, 2)

// --- weak aliases: stored but not expanded unless asked ----------------------
// "坑" also names 踩坑, so as a weak form it must not drag every pitfall into a
// planting-hole search; the response says what it held back.
call('kg_alias_upsert', { canonical: '踩坑', aliases: ['失误'], weakAliases: ['坑'] })
call('kg_node_upsert', { id: 'pitfall-one', kind: 'pitfall', name: '一次失误', body: '这次踩坑的经过' })
const strongOnly = call('kg_search', { text: '踩坑' })
assert.deepEqual(strongOnly.expanded[0].weakExcluded, ['坑'], 'weak form is reported as excluded')
assert.ok(!strongOnly.expanded[0].aliases.includes('坑'))
const withWeak = call('kg_search', { text: '踩坑', includeWeak: true })
assert.ok(withWeak.expanded[0].aliases.includes('坑'), 'includeWeak brings the broad form in')
assert.equal(withWeak.expanded[0].weakExcluded, undefined)
const groupWithWeak = call('kg_alias_list', { canonical: '踩坑' }).items[0]
assert.deepEqual(groupWithWeak.terms, ['失误', '踩坑'].sort())
assert.deepEqual(groupWithWeak.weakTerms, ['坑'])

// --- deletes: a derived index must be rebuildable ---------------------------
call('kg_node_upsert', { id: 'doomed', name: '待删节点' })
call('kg_edge_add', { src: 'doomed', rel: 'references', dst: 'container-control' })
const nodeRemoval = call('kg_node_delete', { id: 'doomed' })
assert.equal(nodeRemoval.nodesRemoved, 1)
assert.equal(nodeRemoval.edgesRemoved, 1, 'deleting a node removes the edges that touch it')
assert.equal(call('kg_query', { start: 'doomed' }).reached.length, 0)

call('kg_edge_add', { src: 'container-control', rel: 'temp', dst: 'image-control' })
assert.equal(call('kg_edge_delete', { src: 'container-control', rel: 'temp', dst: 'image-control' }).removed, 1)
assert.throws(() => call('kg_edge_delete', { src: 'container-control' }), /pass rel as well/)
assert.throws(() => call('kg_graph_drop', { graph: 'smoke' }), /confirm:true/)

const dropped = call('kg_graph_drop', { graph: 'smoke', confirm: true })
assert.ok(dropped.nodesRemoved > 0 && dropped.aliasesRemoved > 0)
assert.equal(call('kg_stats', {}).nodes, 0, 'drop empties the graph so a re-import starts clean')

// --- weakExcluded must be the complement of what was used ---------------------
// "门禁" is weak in one group and canonical in another; reporting it as excluded
// while also searching it is self-contradictory (this came from real data).
call('kg_alias_upsert', { canonical: 'preflight', aliases: ['preflight.js'], weakAliases: ['门禁'] })
call('kg_alias_upsert', { canonical: '门禁', aliases: ['判据', '断言'] })
const both = call('kg_search', { text: '门禁' })
assert.ok(both.expanded[0].aliases.includes('门禁'), 'the strong meaning still searches the word')
assert.equal(both.expanded[0].weakExcluded, undefined, 'a term being used must not be reported as excluded')

// --- total: recall is a number, not a page -----------------------------------
call('kg_node_upsert', { id: 'recall-a', kind: 'doc', name: '召回甲', body: '同一个词 召回 出现' })
call('kg_node_upsert', { id: 'recall-b', kind: 'doc', name: '召回乙', body: '同一个词 召回 出现' })
const paged = call('kg_search', { text: '召回', limit: 1 })
assert.equal(paged.returned, 1)
assert.equal(paged.total, 2, 'total reports every match while results stays at the limit')
const all = call('kg_search', { text: '召回', limit: 10 })
assert.equal(all.total, 2)
assert.equal(all.returned, 2)

// Malformed FTS syntax surfaces a usable message, not a raw parser error.
assert.throws(() => call('kg_search', { text: '"unclosed' }), /kg_search could not parse/)

console.log('SMOKE-OK nodes=%d edges=%d tools=%d', call('kg_stats', {}).nodes, call('kg_stats', {}).edges, tools.size)
console.log('mermaid sample:\n' + mermaid.mermaid.split('\n').slice(0, 4).join('\n'))

// Close the database first (Windows keeps the file locked otherwise), then clean up.
for (const dispose of disposers) dispose()
try { rmSync(dir, { recursive: true, force: true }) } catch { /* temp leftovers are harmless */ }
