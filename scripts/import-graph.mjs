// Import nodes and edges into the live knowledge graph through the row's own
// tools, so validation matches what an agent gets.
//
//   node scripts/import-graph.mjs <graph.json> [--graph default] [--dry-run]
//
// The file is { nodes: [{id, kind?, name?, body?, props?}], edges: [{src, rel, dst, props?}] }.
// An edge whose endpoint is absent from `nodes` is reported before import, because
// kg_edge_add would silently create a placeholder node for it.
import { readFileSync } from 'node:fs'

const args = process.argv.slice(2)
const source = args[0]
if (source === undefined) {
  console.error('usage: node scripts/import-graph.mjs <graph.json> [--graph name] [--dry-run]')
  process.exit(2)
}
const flag = name => args.includes(name)
const option = (name, fallback) => {
  const index = args.indexOf(name)
  return index === -1 ? fallback : args[index + 1]
}
const graph = option('--graph', 'default')
const dryRun = flag('--dry-run')

const payload = JSON.parse(readFileSync(source, 'utf8'))
const nodes = Array.isArray(payload.nodes) ? payload.nodes : []
const edges = Array.isArray(payload.edges) ? payload.edges : []
if (nodes.length === 0) throw new Error('expected { nodes: [...], edges: [...] } with at least one node')

const ids = new Set(nodes.map(node => String(node.id)))
const dangling = edges.filter(edge => !ids.has(String(edge.src)) || !ids.has(String(edge.dst)))
if (dangling.length > 0) {
  console.log(`dangling edges (${dangling.length}) — kg_edge_add would auto-create placeholders:`)
  for (const edge of dangling.slice(0, 10)) console.log(`  ${edge.src} --${edge.rel}--> ${edge.dst}`)
}

const mod = await import('../vendor/knowledge-graph/index.js')
const tools = new Map()
const disposers = []
mod.apply({
  tools: { register: descriptor => tools.set(descriptor.name, descriptor) },
  effect: fn => { disposers.push(fn) },
}, { graph })
const call = (name, a) => tools.get(name).execute(a, {})

const before = call('kg_stats', { graph })
let writtenNodes = 0
let writtenEdges = 0
if (!dryRun) {
  for (const node of nodes) {
    call('kg_node_upsert', {
      graph,
      id: String(node.id),
      name: node.name,
      kind: node.kind,
      body: node.body,
      props: node.props,
    })
    writtenNodes += 1
  }
  for (const edge of edges) {
    call('kg_edge_add', {
      graph,
      src: String(edge.src),
      rel: String(edge.rel),
      dst: String(edge.dst),
      props: edge.props,
    })
    writtenEdges += 1
  }
}
const after = call('kg_stats', { graph })

console.log(`nodes: ${nodes.length} edges: ${edges.length}${dryRun ? ' [dry-run, nothing written]' : ''}`)
console.log(`written: ${writtenNodes}/${writtenEdges}; dangling: ${dangling.length}`)
console.log(`before: nodes=${before.nodes} edges=${before.edges}`)
console.log(`after:  nodes=${after.nodes} edges=${after.edges}`)
console.log(`kinds=${JSON.stringify(after.kinds)}`)
console.log(`relations=${JSON.stringify(after.relations)}`)
for (const dispose of disposers) dispose()
