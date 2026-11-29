/**
 * dsh-util-plugs row: a small on-disk knowledge graph for agents.
 *
 * Storage is `node:sqlite` (built into Node 24), so the bundle keeps its
 * "zero npm dependencies" contract: no native build, no install step. One
 * database file hosts every graph; `graph` scopes rows so two projects can
 * share the machine without mixing their entities.
 *
 * The model is deliberately plain — nodes, directed labelled edges, and an
 * FTS5 index over node text — because an agent-authored graph is only useful
 * if the agent can write it cheaply and read it back by traversal.
 */
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

export const inject = ['tools']

const SCHEMA_VERSION = 1
const DEFAULT_GRAPH = 'default'
const MAX_DEPTH = 6
const MAX_DUMP_NODES = 2000

const dbPath = () => process.env.DSH_KNOWLEDGE_GRAPH_DB || join(
  process.env.DSH_HOME || join(homedir(), '.dsh'), 'knowledge-graph', 'graph.sqlite',
)

const SCHEMA = `
PRAGMA journal_mode = wal;
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS node (
  graph TEXT NOT NULL,
  id TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  props TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (graph, id)
);
CREATE TABLE IF NOT EXISTS edge (
  graph TEXT NOT NULL,
  src TEXT NOT NULL,
  rel TEXT NOT NULL,
  dst TEXT NOT NULL,
  props TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  PRIMARY KEY (graph, src, rel, dst)
);
CREATE INDEX IF NOT EXISTS edge_src ON edge (graph, src, rel);
CREATE INDEX IF NOT EXISTS edge_dst ON edge (graph, dst, rel);
CREATE VIRTUAL TABLE IF NOT EXISTS node_fts USING fts5(
  graph UNINDEXED, id UNINDEXED, text, tokenize = 'unicode61'
);
CREATE TABLE IF NOT EXISTS alias (
  graph TEXT NOT NULL,
  term TEXT NOT NULL,
  canonical TEXT NOT NULL,
  -- A weak alias is a form that also names other things ("坑" is both a planting
  -- hole and a pitfall). It is stored, but excluded from expansion unless asked
  -- for, so one over-broad word cannot flood every result.
  weak INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (graph, term, canonical)
);
CREATE INDEX IF NOT EXISTS alias_term ON alias (graph, term);
`

const now = () => Date.now()

const isPlainObject = value => typeof value === 'object' && value !== null && !Array.isArray(value)

const textOf = value => (typeof value === 'string' ? value.trim() : '')

const jsonText = value => {
  if (value === undefined || value === null) return '{}'
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed === '') return '{}'
    try {
      const parsed = JSON.parse(trimmed)
      return isPlainObject(parsed) ? JSON.stringify(parsed) : '{}'
    } catch { return '{}' }
  }
  return isPlainObject(value) ? JSON.stringify(value) : '{}'
}

const parseProps = raw => {
  try {
    const parsed = JSON.parse(raw)
    return isPlainObject(parsed) ? parsed : {}
  } catch { return {} }
}

const output = {
  schema: { type: 'object', additionalProperties: true },
  render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }],
}

const desc = (name, description, properties = {}, required = []) => ({
  name, description,
  parameters: { type: 'object', properties, required, additionalProperties: false },
  output,
  presentCall: () => ({ card: 'generic', title: name, kind: 'read' }),
})

const str = description => ({ type: 'string', description })
const num = description => ({ type: 'number', description })
const arr = description => ({ type: 'array', items: { type: 'string' }, description })
const obj = description => ({ type: 'object', additionalProperties: true, description })

/** Normalise a caller-supplied graph name, falling back to the configured default. */
const graphOf = (value, fallback) => {
  const name = textOf(value)
  return name === '' ? fallback : name
}

/**
 * FTS5's `unicode61` treats a run of CJK characters as ONE token, so a body of
 * Chinese prose is unsearchable by word. Splitting every CJK codepoint with a
 * space makes each character a token; a multi-character query then becomes an
 * adjacent-token phrase, which is exactly the substring behaviour a reader
 * expects. ASCII text is left untouched so `OR`/`-term` syntax still works.
 */
const CJK = '\\u3040-\\u30ff\\u3400-\\u4dbf\\u4e00-\\u9fff\\uf900-\\ufaff'
const CJK_CHAR = new RegExp(`([${CJK}])`, 'g')
const CJK_JOIN = new RegExp(`([${CJK}]) (?=[${CJK}])`, 'g')

const toSearchable = text => text.replace(CJK_CHAR, ' $1 ').replace(/\s+/g, ' ').trim()

/** Undo {@link toSearchable} for display, so snippets read like the source. */
const fromSearchable = text => text.replace(CJK_JOIN, '$1')

/**
 * Turn an author-written query into an FTS5 expression over the split index: every
 * run of CJK becomes an adjacent-token phrase, so "光标穿透" matches the indexed
 * "光 标 穿 透" while ASCII words and FTS5 operators (OR, NOT, -term) pass through.
 */
const buildMatch = text => text.replace(new RegExp(`[${CJK}]+`, 'g'), run => `"${run.split('').join(' ')}"`)

/**
 * Render one alias form as a literal FTS5 phrase. Alias forms come from a data
 * file, not from the caller's query, so `@anchor` or `M01~M43` must be matched
 * literally instead of being parsed as FTS5 syntax; a doubled quote is FTS5's
 * escape inside a phrase. CJK is split first (`toSearchable`) so the phrase
 * matches the per-character index instead of a single unbroken token.
 */
const asPhrase = text => `"${toSearchable(text).replace(/"/g, '""')}"`

const FTS_SYNTAX = /["*()]|\b(?:OR|AND|NOT)\b|(?:^|\s)-\w/u

/**
 * Read the alias groups of one graph as `Map<lowercasedTerm, {canonical, speakers:Set}>`.
 * A term may belong to several concepts ("树" is both a defence tree and a breeding
 * tree), so the value holds every canonical it maps to.
 */
const aliasIndex = (db, graph) => {
  const rows = db.prepare('SELECT term, canonical FROM alias WHERE graph=?').all(graph)
  const index = new Map()
  for (const row of rows) {
    const key = row.term.toLowerCase()
    const entry = index.get(key)
    if (entry === undefined) index.set(key, { canonical: row.canonical, canonicals: new Set([row.canonical]) })
    else entry.canonicals.add(row.canonical)
  }
  return index
}

/**
 * All surface forms of the concepts one query token belongs to (one hop, never
 * recursive). Weak forms are stored but left out unless `includeWeak` is set,
 * because they name several things and would otherwise dominate the results.
 */
const expandTerm = (db, graph, term, includeWeak = false) => {
  const key = term.toLowerCase()
  const rows = db.prepare(`
    SELECT DISTINCT other.term AS term, other.canonical AS canonical, other.weak AS weak
    FROM alias AS hit
    JOIN alias AS other ON other.graph = hit.graph AND other.canonical = hit.canonical
    WHERE hit.graph = :graph AND lower(hit.term) = :key
    ORDER BY other.term
  `).all({ graph, key })
  if (rows.length === 0) return null
  const used = includeWeak ? rows : rows.filter(row => row.weak === 0)
  if (used.length === 0) return null
  // `weakExcluded` is the COMPLEMENT of what was used, not "every weak form":
  // a term can be weak in one group and canonical in another ("门禁"), and
  // reporting it as excluded while also using it is self-contradictory.
  const usedTerms = new Set(used.map(row => row.term))
  const weakExcluded = rows.filter(row => !usedTerms.has(row.term)).map(row => row.term)
  return {
    canonical: [...new Set(used.map(row => row.canonical))],
    aliases: used.map(row => row.term),
    ...weakExcluded.length === 0 ? {} : { weakExcluded },
  }
}

/** Index one node's searchable text; the rowid is the node's rowid so updates replace cleanly. */
const reindexNode = (db, graph, id) => {
  const row = db.prepare('SELECT rowid AS rid, kind, name, body, props FROM node WHERE graph=? AND id=?').get(graph, id)
  db.prepare('DELETE FROM node_fts WHERE graph=? AND id=?').run(graph, id)
  if (row === undefined) return
  const searchable = [row.kind, row.name, row.body, row.props].filter(part => typeof part === 'string' && part !== '').join('\n')
  db.prepare('INSERT INTO node_fts (rowid, graph, id, text) VALUES (?,?,?,?)').run(row.rid, graph, id, toSearchable(searchable))
}

/** Create a placeholder node so an edge never references something absent. */
const ensureNode = (db, graph, id) => {
  const existing = db.prepare('SELECT id FROM node WHERE graph=? AND id=?').get(graph, id)
  if (existing !== undefined) return false
  const stamp = now()
  db.prepare('INSERT INTO node (graph,id,kind,name,body,props,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(graph, id, '', '', '', '{}', stamp, stamp)
  reindexNode(db, graph, id)
  return true
}

export function apply(ctx, config) {
  const cfg = isPlainObject(config) ? config : {}
  const defaultGraph = textOf(cfg.graph) === '' ? DEFAULT_GRAPH : textOf(cfg.graph)
  const file = dbPath()
  mkdirSync(dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec(SCHEMA)
  {
    // Databases created before the alias table carried `weak` must gain the
    // column in place; CREATE TABLE IF NOT EXISTS cannot do that.
    const columns = db.prepare('PRAGMA table_info(alias)').all()
    if (!columns.some(column => column.name === 'weak')) {
      db.exec('ALTER TABLE alias ADD COLUMN weak INTEGER NOT NULL DEFAULT 0')
    }
  }
  db.prepare('INSERT INTO meta (key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value')
    .run('schema_version', String(SCHEMA_VERSION))
  ctx.effect(() => () => db.close())

  const register = (descriptor, execute) => ctx.tools.register({ ...descriptor, execute })

  register(desc('kg_node_upsert', 'Create or update one knowledge-graph node (upsert by graph+id). `kind` is your own vocabulary (e.g. control, api, doc, bug); `body` is the searchable text; `props` holds structured fields.', {
    id: str('Stable node id, e.g. "container-control" or a file path.'),
    name: str('Human-readable name. Omitted on update keeps the previous value.'),
    kind: str('Node type in your own vocabulary.'),
    body: str('Searchable free text (summary, quotes, notes).'),
    props: obj('Structured properties; merged into the existing object.'),
    graph: str('Graph name; defaults to the configured graph.'),
  }, ['id']), args => {
    const graph = graphOf(args.graph, defaultGraph)
    const id = textOf(args.id)
    if (id === '') throw new Error('id is required')
    const existing = db.prepare('SELECT * FROM node WHERE graph=? AND id=?').get(graph, id)
    const stamp = now()
    const name = textOf(args.name) === '' ? (existing?.name ?? '') : textOf(args.name)
    const kind = textOf(args.kind) === '' ? (existing?.kind ?? '') : textOf(args.kind)
    const body = textOf(args.body) === '' ? (existing?.body ?? '') : textOf(args.body)
    const incoming = jsonText(args.props)
    const mergedProps = { ...(existing === undefined ? {} : parseProps(existing.props)), ...parseProps(incoming) }
    if (existing === undefined) {
      db.prepare('INSERT INTO node (graph,id,kind,name,body,props,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)')
        .run(graph, id, kind, name, body, JSON.stringify(mergedProps), stamp, stamp)
    } else {
      db.prepare('UPDATE node SET kind=?, name=?, body=?, props=?, updated_at=? WHERE graph=? AND id=?')
        .run(kind, name, body, JSON.stringify(mergedProps), stamp, graph, id)
    }
    reindexNode(db, graph, id)
    return { ok: true, graph, id, created: existing === undefined, name, kind }
  })

  register(desc('kg_edge_add', 'Add one directed labelled edge between two nodes, creating either endpoint when it does not exist yet. Re-adding the same (src, rel, dst) only merges props.', {
    src: str('Source node id.'),
    rel: str('Relation label, e.g. "belongs_to", "replaces", "requires".'),
    dst: str('Target node id.'),
    props: obj('Structured edge properties.'),
    graph: str('Graph name; defaults to the configured graph.'),
  }, ['src', 'rel', 'dst']), args => {
    const graph = graphOf(args.graph, defaultGraph)
    const src = textOf(args.src)
    const rel = textOf(args.rel)
    const dst = textOf(args.dst)
    if (src === '' || rel === '' || dst === '') throw new Error('src, rel and dst are required')
    const createdSrc = ensureNode(db, graph, src)
    const createdDst = ensureNode(db, graph, dst)
    const existing = db.prepare('SELECT props FROM edge WHERE graph=? AND src=? AND rel=? AND dst=?').get(graph, src, rel, dst)
    const merged = { ...(existing === undefined ? {} : parseProps(existing.props)), ...parseProps(jsonText(args.props)) }
    if (existing === undefined) {
      db.prepare('INSERT INTO edge (graph,src,rel,dst,props,created_at) VALUES (?,?,?,?,?,?)')
        .run(graph, src, rel, dst, JSON.stringify(merged), now())
    } else {
      db.prepare('UPDATE edge SET props=? WHERE graph=? AND src=? AND rel=? AND dst=?').run(JSON.stringify(merged), graph, src, rel, dst)
    }
    return { ok: true, graph, src, rel, dst, created: existing === undefined, createdNodes: [createdSrc ? src : null, createdDst ? dst : null].filter(Boolean) }
  })

  register(desc('kg_query', `Walk the graph from a node out to a bounded depth (max ${MAX_DEPTH}) and return the reached nodes with their path. Cycles are cut per path, so a self-referencing graph terminates. \`where\` filters individual edges by their props, e.g. {"source":"AGENTS.md"}.`, {
    start: str('Node id to start from.'),
    depth: num('Maximum hops (default 2).'),
    rel: str('Only follow edges with this relation label.'),
    direction: str('"out" (default), "in" or "both".'),
    where: obj('Edge props that must match exactly, e.g. {"source":"AGENTS.md"} or {"confidence":1}.'),
    graph: str('Graph name; defaults to the configured graph.'),
  }, ['start']), args => {
    const graph = graphOf(args.graph, defaultGraph)
    const start = textOf(args.start)
    if (start === '') throw new Error('start is required')
    const requested = typeof args.depth === 'number' && Number.isFinite(args.depth) ? Math.trunc(args.depth) : 2
    const depth = Math.min(Math.max(requested, 1), MAX_DEPTH)
    const rel = textOf(args.rel)
    const direction = textOf(args.direction) === '' ? 'out' : textOf(args.direction)
    if (!['out', 'in', 'both'].includes(direction)) throw new Error('direction must be out, in or both')
    // Edge-props filter: `json_extract` is available in Node's SQLite build
    // (verified), so each key becomes an exact-match comparison on the JSON prop.
    const where = isPlainObject(args.where) ? args.where : {}
    const whereKeys = Object.keys(where).filter(key => where[key] !== undefined && where[key] !== null)
    const whereSql = whereKeys.map((key, index) => ` AND json_extract(props, :wk${index}) = :wv${index}`).join('')
    const whereParams = Object.fromEntries(whereKeys.flatMap((key, index) => [
      [`wk${index}`, `$.${key}`],
      [`wv${index}`, typeof where[key] === 'boolean' ? (where[key] ? 1 : 0) : where[key]],
    ]))
    // `a` is the node we expand FROM and `b` the node reached, so one recursive
    // query serves all three directions: "out" walks src -> dst, "in" walks
    // dst -> src, and "both" unions the two.
    const forward = `SELECT src AS a, rel AS r, dst AS b, props AS p FROM edge WHERE graph=:graph AND (:rel='' OR rel=:rel)${whereSql}`
    const backward = `SELECT dst AS a, rel AS r, src AS b, props AS p FROM edge WHERE graph=:graph AND (:rel='' OR rel=:rel)${whereSql}`
    const steps = direction === 'both' ? `${forward} UNION ALL ${backward}`
      : direction === 'in' ? backward
        : forward
    const rows = db.prepare(`
      WITH RECURSIVE walk (node, depth, path, via, props) AS (
        SELECT :start, 0, '>' || :start || '>', '', ''
        UNION ALL
        SELECT steps.b, walk.depth + 1, walk.path || steps.b || '>', steps.r, steps.p
        FROM walk JOIN (${steps}) AS steps ON steps.a = walk.node
        WHERE walk.depth < :depth AND instr(walk.path, '>' || steps.b || '>') = 0
      )
      SELECT walk.node AS id, walk.depth AS depth, walk.via AS via, walk.props AS edgeProps,
             node.kind AS kind, node.name AS name
      FROM walk LEFT JOIN node ON node.graph = :graph AND node.id = walk.node
      ORDER BY walk.depth, walk.node
    `).all({ graph, rel, start, depth, ...whereParams })
    const reached = rows.filter(row => row.depth > 0)
    return {
      ok: true,
      graph,
      start,
      depth,
      direction,
      rel: rel === '' ? null : rel,
      where: whereKeys.length === 0 ? null : where,
      reached: reached.map(row => ({
        id: row.id, depth: row.depth, via: row.via, kind: row.kind ?? '', name: row.name ?? '',
        edgeProps: parseProps(row.edgeProps ?? '{}'),
      })),
      startNode: rows.find(row => row.depth === 0) ?? null,
      truncated: reached.length >= 500,
    }
  })

  register(desc('kg_search', 'Full-text search (SQLite FTS5) over node kind/name/body/props. Query terms are expanded through the graph\u2019s alias table, so searching one name of a concept also finds its other names; the response reports which terms were used.', {
    text: str('Search terms; FTS5 syntax is supported (quotes for phrases, OR, -exclusion).'),
    limit: num('Maximum rows (default 10, max 50).'),
    kind: str('Restrict to one node kind.'),
    expand: { type: 'boolean', description: 'Expand terms through the alias table (default true). Set false for an exact, literal query.' },
    includeWeak: { type: 'boolean', description: 'Also expand weak aliases — forms that name several concepts (default false, because one broad word can flood the results).' },
    graph: str('Graph name; defaults to the configured graph.'),
  }, ['text']), args => {
    const graph = graphOf(args.graph, defaultGraph)
    const text = textOf(args.text)
    if (text === '') throw new Error('text is required')
    const requested = typeof args.limit === 'number' && Number.isFinite(args.limit) ? Math.trunc(args.limit) : 10
    const limit = Math.min(Math.max(requested, 1), 50)
    const kind = textOf(args.kind)
    const wantsExpand = args.expand !== false
    const expansions = []
    let match
    let expansionSkipped = null
    if (!wantsExpand) match = buildMatch(text)
    else if (FTS_SYNTAX.test(text)) {
      // An operator query has its own intentional semantics; rewriting it through
      // aliases would silently change what the caller asked for.
      match = buildMatch(text)
      expansionSkipped = 'operator-query'
    } else {
      const tokens = text.split(/\s+/u).filter(Boolean)
      const parts = []
      for (const token of tokens) {
        const expanded = expandTerm(db, graph, token, args.includeWeak === true)
        if (expanded === null) {
          parts.push(buildMatch(token))
          continue
        }
        expansions.push({ term: token, canonicals: expanded.canonical, aliases: expanded.aliases, ...expanded.weakExcluded === undefined ? {} : { weakExcluded: expanded.weakExcluded } })
        parts.push('(' + expanded.aliases.map(alias => asPhrase(alias)).join(' OR ') + ')')
      }
      match = parts.join(' ')
    }
    let rows
    let total
    try {
      rows = db.prepare(`
        SELECT node.id AS id, node.kind AS kind, node.name AS name,
               snippet(node_fts, 2, '[', ']', '…', 18) AS snippet, bm25(node_fts) AS score
        FROM node_fts JOIN node ON node.graph = node_fts.graph AND node.id = node_fts.id
        WHERE node_fts.graph = :graph AND node_fts.text MATCH :q AND (:kind = '' OR node.kind = :kind)
        ORDER BY score LIMIT :limit
      `).all({ graph, q: match, kind, limit })
      // Recall is reported as a number, so the caller needs the match count and
      // not just the page it happened to receive.
      total = db.prepare(`
        SELECT COUNT(*) AS n
        FROM node_fts JOIN node ON node.graph = node_fts.graph AND node.id = node_fts.id
        WHERE node_fts.graph = :graph AND node_fts.text MATCH :q AND (:kind = '' OR node.kind = :kind)
      `).get({ graph, q: match, kind }).n
    } catch (error) {
      // FTS5 rejects malformed queries; an author-written graph should answer
      // with a usable message rather than a raw parser error.
      throw new Error(`kg_search could not parse "${text}": ${error.message}`)
    }
    return {
      ok: true, graph, text, match, kind: kind === '' ? null : kind,
      expanded: expansions,
      expansionSkipped,
      total,
      returned: rows.length,
      results: rows.map(row => ({
        id: row.id, kind: row.kind ?? '', name: row.name ?? '', snippet: fromSearchable(row.snippet), score: row.score,
      })),
    }
  })

  register(desc('kg_alias_upsert', 'Teach the graph that several surface forms mean the same concept, so kg_search finds all of them. Every term (including the canonical name) becomes searchable and expansion is one hop only. Re-upserting the same canonical adds the new names without dropping existing ones. `weakAliases` are stored but excluded from expansion by default, for forms that also name other concepts.', {
    canonical: str('The preferred name of the concept, e.g. "种植坑".'),
    aliases: arr('Other names that mean it, e.g. ["空坑","slot"].'),
    weakAliases: arr('Forms that also name other concepts (e.g. "坑" is a planting hole and a pitfall). Stored, but only used when kg_search is called with includeWeak.'),
    replace: { type: 'boolean', description: 'Replace the group instead of merging into it (default false).' },
    graph: str('Graph name; defaults to the configured graph.'),
  }, ['canonical']), args => {
    const graph = graphOf(args.graph, defaultGraph)
    const canonical = textOf(args.canonical)
    if (canonical === '') throw new Error('canonical is required')
    const list = value => Array.isArray(value)
      ? value.filter(alias => typeof alias === 'string').map(alias => alias.trim()).filter(Boolean)
      : []
    const aliases = list(args.aliases)
    const weakAliases = list(args.weakAliases)
    if (args.replace === true) db.prepare('DELETE FROM alias WHERE graph=? AND canonical=?').run(graph, canonical)
    const insert = db.prepare('INSERT INTO alias (graph, term, canonical, weak) VALUES (?,?,?,?) ON CONFLICT(graph, term, canonical) DO UPDATE SET weak=excluded.weak')
    insert.run(graph, canonical, canonical, 0)
    for (const alias of aliases) insert.run(graph, alias, canonical, 0)
    for (const alias of weakAliases) insert.run(graph, alias, canonical, 1)
    const rows = db.prepare('SELECT term, weak FROM alias WHERE graph=? AND canonical=? ORDER BY weak, term').all(graph, canonical)
    return {
      ok: true, graph, canonical,
      terms: rows.filter(row => row.weak === 0).map(row => row.term),
      weakTerms: rows.filter(row => row.weak !== 0).map(row => row.term),
      replaced: args.replace === true,
    }
  })

  register(desc('kg_alias_list', 'List the alias groups of one graph: each canonical concept with every surface form that expands to it. Use it to audit what kg_search will expand before trusting a miss.', {
    canonical: str('Only this concept; omitted lists every group.'),
    graph: str('Graph name; defaults to the configured graph.'),
  }), args => {
    const graph = graphOf(args.graph, defaultGraph)
    const canonical = textOf(args.canonical)
    const rows = db.prepare(`
      SELECT canonical, term, weak FROM alias WHERE graph = :graph AND (:canonical = '' OR canonical = :canonical)
      ORDER BY canonical, weak, term
    `).all({ graph, canonical })
    const groups = new Map()
    for (const row of rows) {
      const entry = groups.get(row.canonical) ?? { canonical: row.canonical, terms: [], weakTerms: [] }
      if (row.weak === 0) entry.terms.push(row.term)
      else entry.weakTerms.push(row.term)
      groups.set(row.canonical, entry)
    }
    const list = [...groups.values()]
    return { ok: true, graph, groups: list.length, count: list.length, items: list }
  })

  register(desc('kg_alias_remove', 'Remove one alias group (all of its names) or a single surface form from a group.', {
    canonical: str('Concept whose group to remove (removes the whole group).'),
    term: str('Remove only this surface form; with `canonical`, removes just that pair.'),
    graph: str('Graph name; defaults to the configured graph.'),
  }), args => {
    const graph = graphOf(args.graph, defaultGraph)
    const canonical = textOf(args.canonical)
    const term = textOf(args.term)
    if (canonical === '' && term === '') throw new Error('canonical or term is required')
    const info = canonical !== '' && term !== ''
      ? db.prepare('DELETE FROM alias WHERE graph=? AND canonical=? AND term=?').run(graph, canonical, term)
      : canonical !== ''
        ? db.prepare('DELETE FROM alias WHERE graph=? AND canonical=?').run(graph, canonical)
        : db.prepare('DELETE FROM alias WHERE graph=? AND term=?').run(graph, term)
    return { ok: true, graph, canonical: canonical === '' ? null : canonical, term: term === '' ? null : term, removed: Number(info.changes ?? 0) }
  })

  register(desc('kg_node_delete', 'Delete one node and every edge that touches it. A graph is a derived index, so a re-import must be able to remove what the source no longer has.', {
    id: str('Node id to delete.'),
    graph: str('Graph name; defaults to the configured graph.'),
  }, ['id']), args => {
    const graph = graphOf(args.graph, defaultGraph)
    const id = textOf(args.id)
    if (id === '') throw new Error('id is required')
    const node = db.prepare('DELETE FROM node WHERE graph=? AND id=?').run(graph, id)
    const edges = db.prepare('DELETE FROM edge WHERE graph=? AND (src=? OR dst=?)').run(graph, id, id)
    db.prepare('DELETE FROM node_fts WHERE graph=? AND id=?').run(graph, id)
    return { ok: true, graph, id, nodesRemoved: Number(node.changes ?? 0), edgesRemoved: Number(edges.changes ?? 0) }
  })

  register(desc('kg_edge_delete', 'Delete edges by exact (src, rel, dst), or every edge of one relation label when only `rel` is given.', {
    src: str('Source node id.'),
    rel: str('Relation label.'),
    dst: str('Target node id.'),
    graph: str('Graph name; defaults to the configured graph.'),
  }), args => {
    const graph = graphOf(args.graph, defaultGraph)
    const src = textOf(args.src)
    const rel = textOf(args.rel)
    const dst = textOf(args.dst)
    if (src === '' && rel === '' && dst === '') throw new Error('give src+rel+dst, or rel alone')
    if (src !== '' && dst !== '' && rel !== '') {
      const info = db.prepare('DELETE FROM edge WHERE graph=? AND src=? AND rel=? AND dst=?').run(graph, src, rel, dst)
      return { ok: true, graph, removed: Number(info.changes ?? 0), scope: 'one-edge' }
    }
    if (rel !== '') {
      const info = db.prepare('DELETE FROM edge WHERE graph=? AND rel=?').run(graph, rel)
      return { ok: true, graph, rel, removed: Number(info.changes ?? 0), scope: 'relation' }
    }
    throw new Error('deleting by src or dst alone would silently drop unrelated edges; pass rel as well')
  })

  register(desc('kg_graph_drop', 'Delete an entire graph — its nodes, edges and alias groups — so it can be rebuilt from its source. Requires confirm:true because it is not recoverable.', {
    graph: str('Graph name to drop.'),
    confirm: { type: 'boolean', description: 'Must be true; a guard against an accidental drop.' },
  }, ['graph', 'confirm']), args => {
    const graph = textOf(args.graph)
    if (graph === '') throw new Error('graph is required')
    if (args.confirm !== true) throw new Error('kg_graph_drop requires confirm:true')
    const nodes = db.prepare('DELETE FROM node WHERE graph=?').run(graph)
    const edges = db.prepare('DELETE FROM edge WHERE graph=?').run(graph)
    const aliases = db.prepare('DELETE FROM alias WHERE graph=?').run(graph)
    db.prepare('DELETE FROM node_fts WHERE graph=?').run(graph)
    return {
      ok: true, graph,
      nodesRemoved: Number(nodes.changes ?? 0),
      edgesRemoved: Number(edges.changes ?? 0),
      aliasesRemoved: Number(aliases.changes ?? 0),
    }
  })

  register(desc('kg_stats', 'Counts for one graph: nodes, edges, node kinds and relation labels. Use it to check what has been written before querying.', {
    graph: str('Graph name; defaults to the configured graph.'),
  }), args => {
    const graph = graphOf(args.graph, defaultGraph)
    const nodes = db.prepare('SELECT COUNT(*) AS n FROM node WHERE graph=?').get(graph).n
    const edges = db.prepare('SELECT COUNT(*) AS n FROM edge WHERE graph=?').get(graph).n
    const kinds = db.prepare("SELECT kind, COUNT(*) AS n FROM node WHERE graph=? AND kind<>'' GROUP BY kind ORDER BY n DESC").all(graph)
    const rels = db.prepare('SELECT rel, COUNT(*) AS n FROM edge WHERE graph=? GROUP BY rel ORDER BY n DESC').all(graph)
    const graphs = db.prepare('SELECT graph, COUNT(*) AS n FROM node GROUP BY graph ORDER BY n DESC').all()
    const aliasGroups = db.prepare('SELECT COUNT(DISTINCT canonical) AS n FROM alias WHERE graph=?').get(graph).n
    const aliasTerms = db.prepare('SELECT COUNT(*) AS n FROM alias WHERE graph=?').get(graph).n
    return {
      ok: true,
      graph,
      nodes,
      edges,
      kinds: Object.fromEntries(kinds.map(row => [row.kind, row.n])),
      relations: Object.fromEntries(rels.map(row => [row.rel, row.n])),
      aliasGroups,
      aliasTerms,
      allGraphs: graphs.map(row => ({ graph: row.graph, nodes: row.n })),
      dbPath: file,
    }
  })

  register(desc('kg_dump', 'Export one graph for a document or diagram: "mermaid" (flowchart source you can paste) or "json" (nodes + edges). Bounded to keep output small.', {
    format: str('"mermaid" (default) or "json".'),
    graph: str('Graph name; defaults to the configured graph.'),
    limit: num(`Maximum nodes to export (default 200, max ${MAX_DUMP_NODES}).`),
  }), args => {
    const graph = graphOf(args.graph, defaultGraph)
    const format = textOf(args.format) === '' ? 'mermaid' : textOf(args.format)
    if (!['mermaid', 'json'].includes(format)) throw new Error('format must be mermaid or json')
    const requested = typeof args.limit === 'number' && Number.isFinite(args.limit) ? Math.trunc(args.limit) : 200
    const limit = Math.min(Math.max(requested, 1), MAX_DUMP_NODES)
    const nodes = db.prepare('SELECT id, kind, name FROM node WHERE graph=? ORDER BY id LIMIT ?').all(graph, limit)
    const kept = new Set(nodes.map(node => node.id))
    const edges = db.prepare('SELECT src, rel, dst FROM edge WHERE graph=? ORDER BY src, rel, dst').all(graph)
      .filter(edge => kept.has(edge.src) && kept.has(edge.dst))
    const truncated = db.prepare('SELECT COUNT(*) AS n FROM node WHERE graph=?').get(graph).n > nodes.length
    if (format === 'json') return { ok: true, graph, format, nodes, edges, truncated }
    // Mermaid ids must be safe tokens and unique: derive them from the node's
    // position rather than its id, because two ids can share a hex prefix.
    const keys = new Map(nodes.map((node, index) => [node.id, `n${index}`]))
    const label = node => `"${(node.name === '' ? node.id : node.name).replace(/"/g, "'")}"`
    const lines = ['flowchart TD']
    for (const node of nodes) lines.push(`  ${keys.get(node.id)}[${label(node)}]`)
    for (const edge of edges) lines.push(`  ${keys.get(edge.src)} -->|${edge.rel.replace(/\|/g, '/')}| ${keys.get(edge.dst)}`)
    return {
      ok: true, graph, format, mermaid: lines.join('\n'),
      nodes: nodes.length, edges: edges.length, truncated,
      // The original ids stay available so a reader can map `n0` back.
      keyMap: Object.fromEntries(keys),
    }
  })
}
