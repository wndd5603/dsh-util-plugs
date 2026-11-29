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

assert.deepEqual([...tools.keys()].sort(), ['kg_dump', 'kg_edge_add', 'kg_node_upsert', 'kg_query', 'kg_search', 'kg_stats'])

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

// Malformed FTS syntax surfaces a usable message, not a raw parser error.
assert.throws(() => call('kg_search', { text: '"unclosed' }), /kg_search could not parse/)

console.log('SMOKE-OK nodes=%d edges=%d tools=%d', call('kg_stats', {}).nodes, call('kg_stats', {}).edges, tools.size)
console.log('mermaid sample:\n' + mermaid.mermaid.split('\n').slice(0, 4).join('\n'))

// Close the database first (Windows keeps the file locked otherwise), then clean up.
for (const dispose of disposers) dispose()
try { rmSync(dir, { recursive: true, force: true }) } catch { /* temp leftovers are harmless */ }
