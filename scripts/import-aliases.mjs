// Import a term-alias table into the live knowledge graph, through the row's own
// tools (so validation matches what an agent gets), then report per group:
// which surface forms expansion used, and the FTS5 expression it produced.
//
//   node scripts/import-aliases.mjs <aliases.json> [--graph default] [--include-weak] [--dry-run]
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { homedir } from 'node:os'
import { join } from 'node:path'

const args = process.argv.slice(2)
const source = args[0]
if (source === undefined) {
  console.error('usage: node scripts/import-aliases.mjs <aliases.json> [--graph name] [--include-weak] [--dry-run]')
  process.exit(2)
}
const flag = name => args.includes(name)
const option = (name, fallback) => {
  const index = args.indexOf(name)
  return index === -1 ? fallback : args[index + 1]
}
const graph = option('--graph', 'default')
const includeWeak = flag('--include-weak')
const dryRun = flag('--dry-run')

const payload = JSON.parse(readFileSync(source, 'utf8'))
const concepts = Array.isArray(payload) ? payload : payload.concepts
if (!Array.isArray(concepts)) throw new Error('expected { concepts: [...] } or a bare array')

const mod = await import('../vendor/knowledge-graph/index.js')
const tools = new Map()
const disposers = []
mod.apply({
  tools: { register: descriptor => tools.set(descriptor.name, descriptor) },
  effect: fn => { disposers.push(fn) },
}, { graph })
const call = (name, a) => tools.get(name).execute(a, {})

let imported = 0
let strongTerms = 0
let weakTerms = 0
const report = []
for (const concept of concepts) {
  const canonical = String(concept.canonical ?? concept.id ?? '').trim()
  if (canonical === '') continue
  const strong = (concept.aliases ?? []).filter(a => typeof a === 'string' && a.trim() !== '')
  const weak = (concept.weakAliases ?? []).filter(a => typeof a === 'string' && a.trim() !== '')
  if (!dryRun) {
    const saved = call('kg_alias_upsert', { graph, canonical, aliases: strong, weakAliases: weak, replace: true })
    strongTerms += saved.terms.length
    weakTerms += saved.weakTerms.length
    imported += 1
  }
  // What does a search for the canonical name actually execute? This is where a
  // tokenisation problem shows up, without needing any node to exist yet.
  const probe = call('kg_search', { graph, text: canonical, limit: 1, ...includeWeak ? { includeWeak: true } : {} })
  const entry = probe.expanded[0]
  report.push({
    canonical,
    forms: entry === undefined ? [] : entry.aliases,
    weakExcluded: entry?.weakExcluded ?? [],
    match: probe.match,
    hits: probe.results.length,
  })
}

const groups = call('kg_alias_list', { graph })
const suspicious = report.filter(row => row.match.includes('""') || !row.match.startsWith('('))
console.log(`imported ${imported} groups into graph "${graph}" (strong terms ${strongTerms}, weak ${weakTerms})${dryRun ? ' [dry-run, nothing written]' : ''}`)
console.log(`alias groups now in the graph: ${groups.count}`)
console.log(`\nper-group expansion (canonical -> executed FTS5 expression):`)
for (const row of report) {
  const held = row.weakExcluded.length === 0 ? '' : `  [weak held back: ${row.weakExcluded.join(',')}]`
  console.log(`  ${row.canonical}: ${row.match}${held}`)
}
if (suspicious.length > 0) {
  console.log(`\nSUSPICIOUS expressions (${suspicious.length}):`)
  for (const row of suspicious) console.log(`  ${row.canonical}: ${row.match}`)
}
console.log(`\nfull alias list:\n${JSON.stringify(groups, null, 2)}`)

for (const dispose of disposers) dispose()
