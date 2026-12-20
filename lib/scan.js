/**
 * Repository source scanning for DDD evidence.
 * It is read-only, bounded and regex-based: no code execution, no network,
 * no dependency on TypeScript parsers. Results are candidates for humans to confirm.
 */
import { readFile, readdir, stat } from 'node:fs/promises'
import path from 'node:path'

const SKIP_DIRS = new Set([
  'node_modules', '.git', '.hg', '.svn', '.ddd', 'dist', 'build', 'out', 'coverage', 'vendor',
  '.venv', 'venv', '__pycache__', '.next', '.nuxt', '.idea', '.vscode', 'target', '.turbo', '.cache',
])
const TS_EXT = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'])
const JAVA_EXT = new Set(['.java', '.kt', '.kts'])
const SCANNABLE_EXT = new Set([...TS_EXT, ...JAVA_EXT, '.go', '.rs', '.py', '.sql', '.graphql', '.gql', '.proto'])
const MAX_FILES = 2500
const MAX_BYTES = 400_000

function oneLine(s) { return String(s).replace(/\r?\n/g, ' ').trim() }

function lineOf(text, index) {
  let n = 1
  for (let i = 0; i < index; i++) if (text.charCodeAt(i) === 10) n++
  return n
}

function candidateFor(name) {
  if (/Repository$/.test(name)) return 'repository'
  if (/Service$/.test(name)) return 'service'
  if (/Event$/.test(name)) return 'domainEvent'
  if (/Command$/.test(name)) return 'command'
  if (/Policy$/.test(name)) return 'policy'
  if (/Factory$/.test(name)) return 'factory'
  if (/Specification$/.test(name)) return 'invariant'
  if (/(State|Status)$/.test(name)) return 'stateMachine'
  if (/ReadModel$|Projection$/.test(name)) return 'readModel'
  if (/UseCase$|Handler$/.test(name)) return 'useCase'
  return null
}

function pushMatches(out, regex, text, file, kindResolver) {
  regex.lastIndex = 0
  let m
  while ((m = regex.exec(text)) !== null) {
    const name = m[1]
    if (!name) continue
    const kind = kindResolver ? kindResolver(m) : m.kind || 'symbol'
    out.push({ name, symbolKind: kind, file, line: lineOf(text, m.index) })
    if (m[0].length === 0) regex.lastIndex++
  }
}

function symbolsOf(ext, text, file) {
  const out = []
  if (TS_EXT.has(ext)) {
    for (const kind of ['class', 'interface', 'enum', 'type']) {
      pushMatches(out, new RegExp('^[ \\t]*(?:export\\s+)?(?:default\\s+)?(?:declare\\s+)?(?:abstract\\s+)?' + kind + '\\s+([A-Za-z_$][\\w$]*)', 'gm'), text, file, () => kind)
    }
    pushMatches(out, /^[ \t]*(?:export\s+)?(?:const|let)\s+([A-Z][\w$]*)\s*(?:[:=])/gm, text, file, () => 'const')
    pushMatches(out, /^[ \t]*(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gm, text, file, () => 'function')
  } else if (JAVA_EXT.has(ext)) {
    pushMatches(out, /^[ \t]*(?:(?:public|protected|private|static|final|abstract|sealed|data|open|internal|inline|value)\s+)*(?:class|interface|enum|record|object)\s+([A-Za-z_$][\w$]*)/gm, text, file, (m) => (m[0].match(/\b(class|interface|enum|record|object)\s/) || [])[1] || 'class')
  } else if (ext === '.go') {
    pushMatches(out, /^type\s+([A-Za-z_]\w*)\s+(?:struct|interface)\b/gm, text, file, (m) => (m[0].includes('struct') ? 'struct' : 'interface'))
  } else if (ext === '.rs') {
    pushMatches(out, /^[ \t]*(?:pub(?:\([^)]*\))?\s+)?(?:struct|enum|trait)\s+([A-Za-z_]\w*)/gm, text, file, (m) => (m[0].match(/\b(struct|enum|trait)\s/) || [])[1] || 'struct')
  } else if (ext === '.py') {
    pushMatches(out, /^class\s+([A-Za-z_]\w*)/gm, text, file, () => 'class')
    pushMatches(out, /^(?:async\s+)?def\s+([A-Za-z_]\w*)/gm, text, file, () => 'function')
  } else if (ext === '.sql') {
    pushMatches(out, /CREATE\s+(?:OR\s+REPLACE\s+)?(?:TABLE|VIEW)\s+(?:IF\s+NOT\s+EXISTS\s+)?([A-Za-z_][\w.$]*)/gi, text, file, () => 'table')
  } else if (ext === '.graphql' || ext === '.gql') {
    pushMatches(out, /^(?:type|input|enum|interface|union)\s+([A-Za-z_]\w*)/gm, text, file, (m) => (m[0].match(/^\w+/) || [])[0] || 'type')
  } else if (ext === '.proto') {
    pushMatches(out, /^(?:message|enum|service)\s+([A-Za-z_]\w*)/gm, text, file, (m) => (m[0].match(/^\w+/) || [])[0] || 'message')
  }
  return out
}

async function collectFiles(root, roots, state) {
  const files = []
  for (const rootRel of roots) {
    const start = path.resolve(root, rootRel)
    const rel = path.relative(root, start)
    if (rel.startsWith('..')) throw new Error('扫描范围必须在仓库内：' + rootRel)
    async function walk(dir) {
      if (state.skipped || files.length >= MAX_FILES) return
      let entries = []
      try { entries = await readdir(dir, { withFileTypes: true }) } catch { return }
      entries.sort((a, b) => a.name.localeCompare(b.name))
      for (const e of entries) {
        if (files.length >= MAX_FILES) break
        if (e.isDirectory()) {
          if (SKIP_DIRS.has(e.name) || e.name.startsWith('.')) continue
          await walk(path.join(dir, e.name))
        } else if (e.isFile()) {
          const ext = path.extname(e.name).toLowerCase()
          if (!SCANNABLE_EXT.has(ext)) continue
          files.push(path.join(dir, e.name))
        }
      }
    }
    await walk(start)
  }
  return files
}

export async function scanSource(root, options = {}) {
  const roots = Array.isArray(options.roots) && options.roots.length ? options.roots : ['.']
  const mode = options.mode || 'symbols'
  const limit = Math.max(1, Math.min(200, Number(options.limit) || 60))
  const query = String(options.query || '').toLowerCase()
  const files = await collectFiles(root, roots, {})
  let checked = 0
  let unreadable = 0

  if (mode === 'gaps') return gapsFromModel(options.model)

  if (mode === 'coupling') {
    const edges = new Map()
    for (const file of files) {
      let text
      try {
        const s = await stat(file)
        if (s.size > MAX_BYTES) continue
        text = await readFile(file, 'utf8')
      } catch { unreadable++; continue }
      checked++
      const rel = path.relative(root, file).split(path.sep).join('/')
      const base = path.dirname(file)
      const specifiers = new Set()
      if (TS_EXT.has(path.extname(file).toLowerCase()) || path.extname(file).toLowerCase() === '.java' || path.extname(file).toLowerCase() === '.kt') {
        const re = /(?:from\s+|require\s*\(\s*|import\s+|@import\s+)['"]([^'"]+)['"]/g
        let m
        while ((m = re.exec(text))) specifiers.add(m[1])
      } else if (path.extname(file).toLowerCase() === '.py') {
        const re = /^(?:from|import)\s+([A-Za-z_][\w.]*)/gm
        let m
        while ((m = re.exec(text))) specifiers.add(m[1])
      } else if (path.extname(file).toLowerCase() === '.go') {
        const re = /"([^"]+)"/g
        let m
        while ((m = re.exec(text))) if (m[1].includes('/') && !m[1].includes('.')) specifiers.add(m[1])
      }
      const fromScope = scopeOf(rel)
      for (const spec of specifiers) {
        let targetRel = null
        if (spec.startsWith('.')) {
          const abs = path.resolve(base, spec)
          targetRel = path.relative(root, abs).split(path.sep).join('/')
        } else if (spec.startsWith('/')) {
          targetRel = spec.slice(1)
        } else {
          const guess = path.join(path.dirname(rel), spec.replace(/\./g, '/'))
          targetRel = guess
        }
        const toScope = scopeOf(targetRel)
        if (!toScope || toScope === fromScope) continue
        const key = fromScope + ' -> ' + toScope
        edges.set(key, (edges.get(key) || 0) + 1)
      }
    }
    const items = [...edges.entries()].map(([edge, count]) => ({ edge, count }))
      .filter((e) => !query || e.edge.toLowerCase().includes(query))
      .sort((a, b) => b.count - a.count).slice(0, limit)
    return { mode, roots, filesScanned: checked, unreadable, totalEdges: edges.size, items, note: '导入/引用的近似统计，只用于提示边界候选；不是精确的依赖图。' }
  }

  const grouped = new Map()
  let symbolCount = 0
  for (const file of files) {
    let text
    try {
      const s = await stat(file)
      if (s.size > MAX_BYTES) continue
      text = await readFile(file, 'utf8')
    } catch { unreadable++; continue }
    checked++
    const rel = path.relative(root, file).split(path.sep).join('/')
    for (const sym of symbolsOf(path.extname(file).toLowerCase(), text, rel)) {
      if (query && !(sym.name.toLowerCase().includes(query) || sym.file.toLowerCase().includes(query))) continue
      symbolCount++
      const key = sym.name
      if (!grouped.has(key)) grouped.set(key, { name: sym.name, symbolKind: sym.symbolKind, candidate: candidateFor(sym.name), occurrences: 0, evidence: [] })
      const row = grouped.get(key)
      row.occurrences++
      if (row.evidence.length < 3) row.evidence.push({ path: sym.file, line: sym.line, symbol: sym.name })
    }
  }
  const all = [...grouped.values()].sort((a, b) => Number(Boolean(b.candidate)) - Number(Boolean(a.candidate)) || a.name.localeCompare(b.name))
  return {
    mode: 'symbols', roots, filesScanned: checked, unreadable, symbolCount,
    total: all.length, truncated: all.length > limit,
    items: all.slice(0, limit),
    note: '符号是按语言正则抽取的候选，不保证是领域模型；候选 kind 只是按名称后缀做的建议。',
  }
}

function scopeOf(rel) {
  const p = rel.split('/').filter(Boolean)
  if (p.length === 0) return '.'
  if (p.length === 1) return p[0].replace(/\.[^.]+$/, '')
  return p.slice(0, 2).join('/')
}

export function gapsFromModel(model) {
  if (!model || !model.initialized) return { mode: 'gaps', initialized: false, items: [] }
  const termsNoEvidence = []
  const termsNoDefinition = []
  const aggsNoInvariant = []
  const aggsNoStateMachine = []
  const invariantsNoEvidence = []
  const aggregateless = []
  for (const [contextId, doc] of Object.entries(model.docs)) {
    for (const g of (doc.glossary || [])) {
      if (!Array.isArray(g.evidence) || g.evidence.length === 0) termsNoEvidence.push({ context: contextId, id: g.id, term: g.term || g.id })
      if (!g.definition) termsNoDefinition.push({ context: contextId, id: g.id, term: g.term || g.id })
    }
    for (const a of (doc.aggregates || [])) {
      if (!Array.isArray(a.invariants) || a.invariants.length === 0) aggsNoInvariant.push({ context: contextId, id: a.id, name: a.name || a.id })
      if (!a.stateMachine) aggsNoStateMachine.push({ context: contextId, id: a.id, name: a.name || a.id })
    }
    for (const i of (doc.invariants || [])) {
      if (!Array.isArray(i.evidence) || i.evidence.length === 0) invariantsNoEvidence.push({ context: contextId, id: i.id, statement: i.statement || i.id })
    }
    for (const e of (doc.entities || [])) if (!e.aggregate) aggregateless.push({ context: contextId, id: e.id, name: e.name || e.id })
  }
  return {
    mode: 'gaps', initialized: true,
    termsNoEvidence, termsNoDefinition, aggsNoInvariant, aggsNoStateMachine,
    invariantsNoEvidence, aggregatelessEntities: aggregateless,
    counts: { termsNoEvidence: termsNoEvidence.length, termsNoDefinition: termsNoDefinition.length, aggregatesNoInvariant: aggsNoInvariant.length, aggregatesNoStateMachine: aggsNoStateMachine.length, invariantsNoEvidence: invariantsNoEvidence.length, aggregatelessEntities: aggregateless.length },
    note: '缺口只是建模提示：不变量、状态机、证据不是每个条目的硬性要求，按需要补。',
  }
}
