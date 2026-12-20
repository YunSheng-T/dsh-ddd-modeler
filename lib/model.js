/**
 * DDD model store.
 *
 * The repository-local .ddd/ directory is the source of truth:
 *   project.yaml        project facts and source roots
 *   contexts.yaml       bounded contexts + context-map relationships
 *   contexts/<id>.yaml  ubiquitous language and tactical DDD models
 *   decisions.yaml      accepted / proposed domain decisions
 *
 * Only these YAML files are model storage; there are no generated Markdown views.
 */
import { existsSync } from 'node:fs'
import { mkdir, readFile, readdir, rename, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { parse, stringify } from 'yaml'

export const DEFAULT_MODEL_DIR = '.ddd'
export const MODEL_VERSION = 1

export const SUBDOMAINS = ['core', 'supporting', 'generic']
export const CONTEXT_STATUSES = ['draft', 'active', 'deprecated']
export const RELATIONSHIP_PATTERNS = [
  'partnership',
  'shared-kernel',
  'customer-supplier',
  'conformist',
  'anti-corruption-layer',
  'open-host-service',
  'published-language',
  'separate-ways',
]
export const SEVERITIES = ['must', 'should']
export const ITEM_STATUSES = ['proposed', 'accepted', 'deprecated']

export const DOC_COLLECTIONS = [
  { kind: 'glossary', path: 'glossary', label: '术语', idPrefix: 'term' },
  { kind: 'aggregate', path: 'aggregates', label: '聚合', idPrefix: 'aggregate' },
  { kind: 'entity', path: 'entities', label: '实体', idPrefix: 'entity' },
  { kind: 'valueObject', path: 'valueObjects', label: '值对象', idPrefix: 'vo' },
  { kind: 'domainEvent', path: 'domainEvents', label: '领域事件', idPrefix: 'event' },
  { kind: 'command', path: 'commands', label: '命令', idPrefix: 'command' },
  { kind: 'service', path: 'services', label: '领域服务', idPrefix: 'service' },
  { kind: 'policy', path: 'policies', label: '策略', idPrefix: 'policy' },
  { kind: 'repository', path: 'repositories', label: '仓储', idPrefix: 'repo' },
  { kind: 'factory', path: 'factories', label: '工厂', idPrefix: 'factory' },
  { kind: 'invariant', path: 'invariants', label: '不变量', idPrefix: 'inv' },
  { kind: 'stateMachine', path: 'stateMachines', label: '状态机', idPrefix: 'sm' },
  { kind: 'useCase', path: 'useCases', label: '用例', idPrefix: 'uc' },
  { kind: 'readModel', path: 'readModels', label: '读模型', idPrefix: 'rm' },
]

export const DOC_COLLECTION_BY_KIND = Object.fromEntries(DOC_COLLECTIONS.map((c) => [c.kind, c]))
export const ALL_KINDS = ['context', 'relationship', 'decision', ...DOC_COLLECTIONS.map((c) => c.kind)]

export class ModelError extends Error {
  constructor(message, code = 'model-error') {
    super(message)
    this.name = 'ModelError'
    this.code = code
  }
}

export function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
const arr = (value) => (Array.isArray(value) ? value : [])
const str = (value) => (typeof value === 'string' ? value.trim() : '')

export function normalizeKind(value) {
  const raw = str(value)
  if (!raw) return null
  const c = raw.toLowerCase().replace(/[\s_]+/g, '-').replace(/-/g, '')
  const aliases = {
    context: 'context', contexts: 'context', boundedcontext: 'context', boundedcontexts: 'context',
    relationship: 'relationship', relationships: 'relationship', relation: 'relationship', relations: 'relationship', contextmap: 'relationship',
    decision: 'decision', decisions: 'decision', adr: 'decision',
    glossary: 'glossary', term: 'glossary', terms: 'glossary',
    aggregate: 'aggregate', aggregates: 'aggregate', agg: 'aggregate',
    entity: 'entity', entities: 'entity',
    valueobject: 'valueObject', valueobjects: 'valueObject', vo: 'valueObject', vos: 'valueObject',
    domainevent: 'domainEvent', domainevents: 'domainEvent', event: 'domainEvent', events: 'domainEvent',
    command: 'command', commands: 'command',
    service: 'service', services: 'service', domainservice: 'service', domainservices: 'service',
    policy: 'policy', policies: 'policy',
    repository: 'repository', repositories: 'repository', repo: 'repository', repos: 'repository',
    factory: 'factory', factories: 'factory',
    invariant: 'invariant', invariants: 'invariant', rule: 'invariant', rules: 'invariant',
    statemachine: 'stateMachine', statemachines: 'stateMachine', state: 'stateMachine', states: 'stateMachine',
    usecase: 'useCase', usecases: 'useCase',
    readmodel: 'readModel', readmodels: 'readModel',
  }
  return aliases[c] ?? null
}

export function normalizePattern(value) {
  const c = str(value).toLowerCase().replace(/[\s_]+/g, '-')
  const aliases = {
    acl: 'anti-corruption-layer', anticorruptionlayer: 'anti-corruption-layer',
    sharedkernel: 'shared-kernel', customersupplier: 'customer-supplier',
    openhostservice: 'open-host-service', publishedlanguage: 'published-language',
    separateways: 'separate-ways',
  }
  return aliases[c.replace(/-/g, '')] ?? (RELATIONSHIP_PATTERNS.includes(c) ? c : null)
}

function pathsOf(root, modelDir = DEFAULT_MODEL_DIR) {
  const dir = path.resolve(root, modelDir)
  return {
    modelDir: dir,
    project: path.join(dir, 'project.yaml'),
    contexts: path.join(dir, 'contexts.yaml'),
    contextsDir: path.join(dir, 'contexts'),
    decisions: path.join(dir, 'decisions.yaml'),
    readme: path.join(dir, 'README.md'),
  }
}

export function getPaths(root, modelDir = DEFAULT_MODEL_DIR) {
  return pathsOf(root, modelDir)
}

export function relativeFile(root, absolute) {
  return path.relative(root, absolute).split(path.sep).join('/')
}

async function readIfExists(file) {
  try {
    return await readFile(file, 'utf8')
  } catch (error) {
    if (error && error.code === 'ENOENT') return null
    throw error
  }
}

function parseYamlText(text, file, loadErrors) {
  try {
    return parse(text) ?? {}
  } catch (error) {
    loadErrors.push({
      severity: 'error',
      code: 'yaml-parse',
      message: file + ' 不是合法 YAML：' + str(String(error && error.message).split('\n')[0]),
      file,
    })
    return null
  }
}

function stripUndefined(value) {
  if (Array.isArray(value)) return value.map(stripUndefined)
  if (isObject(value)) {
    const out = {}
    for (const [key, item] of Object.entries(value)) {
      if (item !== undefined) out[key] = stripUndefined(item)
    }
    return out
  }
  return value
}

async function writeYaml(file, value) {
  await mkdir(path.dirname(file), { recursive: true })
  const text = stringify(stripUndefined(value), { lineWidth: 0 }) + '\n'
  const temporary = file + '.' + process.pid + '.tmp'
  await writeFile(temporary, text, 'utf8')
  await rename(temporary, file)
}

function newLoadErrors() {
  return []
}

export async function loadModel(root, options = {}) {
  const rootAbs = path.resolve(root)
  const modelDir = options.modelDir || DEFAULT_MODEL_DIR
  const paths = pathsOf(rootAbs, modelDir)
  const loadErrors = newLoadErrors()
  const projectText = await readIfExists(paths.project)
  if (projectText === null) {
    return {
      initialized: false,
      root: rootAbs,
      modelDir,
      paths,
      project: null,
      contexts: [],
      relationships: [],
      docs: {},
      decisions: [],
      loadErrors,
    }
  }

  const parsedProject = parseYamlText(projectText, relativeFile(rootAbs, paths.project), loadErrors)
  const project = isObject(parsedProject) ? parsedProject : {}
  const contextsText = await readIfExists(paths.contexts)
  const contextsRaw = contextsText === null
    ? {}
    : parseYamlText(contextsText, relativeFile(rootAbs, paths.contexts), loadErrors)
  const contextList = isObject(contextsRaw) ? arr(contextsRaw.contexts) : []

  const docs = {}
  let names = []
  try {
    names = await readdir(paths.contextsDir)
  } catch (error) {
    if (!error || error.code !== 'ENOENT') throw error
  }
  for (const name of names.filter((n) => /\.ya?ml$/i.test(n)).sort()) {
    const file = path.join(paths.contextsDir, name)
    const text = await readIfExists(file)
    if (text === null) continue
    const doc = parseYamlText(text, relativeFile(rootAbs, file), loadErrors)
    if (isObject(doc)) docs[name.replace(/\.(ya?ml)$/i, '')] = doc
  }

  const decisionsText = await readIfExists(paths.decisions)
  const decisionsRaw = decisionsText === null
    ? {}
    : parseYamlText(decisionsText, relativeFile(rootAbs, paths.decisions), loadErrors)

  return {
    initialized: true,
    root: rootAbs,
    modelDir,
    paths,
    project: isObject(project) ? project : {},
    contexts: contextList.filter(isObject),
    relationships: isObject(contextsRaw) ? arr(contextsRaw.relationships).filter(isObject) : [],
    docs,
    decisions: isObject(decisionsRaw) ? arr(decisionsRaw.decisions).filter(isObject) : [],
    loadErrors,
  }
}

async function guessSourceRoots(root) {
  const candidates = ['src', 'app', 'lib', 'packages', 'services', 'server', 'client', 'backend', 'frontend']
  try {
    const entries = await readdir(root, { withFileTypes: true })
    const present = entries.filter((e) => e.isDirectory()).map((e) => e.name)
    const selected = candidates.filter((c) => present.includes(c))
    if (selected.length > 0) return selected
  } catch {
    // The caller gives us a directory; ignore detection failures.
  }
  return ['.']
}

export async function initModel(root, options = {}) {
  const rootAbs = path.resolve(root)
  const modelDir = options.modelDir || DEFAULT_MODEL_DIR
  const current = await loadModel(rootAbs, { modelDir })
  if (current.initialized) {
    throw new ModelError('这个仓库已经有 .ddd 模型了：' + current.paths.modelDir + '。用 ddd_status 查看；不要重新初始化。', 'already-initialized')
  }
  const name = str(options.name) || path.basename(rootAbs) || '未命名领域'
  const description = str(options.description)
  const sourceRoots = Array.isArray(options.sourceRoots) && options.sourceRoots.length > 0
    ? options.sourceRoots.map((p) => String(p)).filter(Boolean)
    : await guessSourceRoots(rootAbs)
  const now = new Date().toISOString()
  const paths = pathsOf(rootAbs, modelDir)

  await writeYaml(paths.project, {
    version: MODEL_VERSION,
    name,
    description,
    language: 'zh-CN',
    sourceRoots,
    createdAt: now,
    updatedAt: now,
  })
  await writeYaml(paths.contexts, { version: MODEL_VERSION, contexts: [], relationships: [] })
  await writeYaml(paths.decisions, { version: MODEL_VERSION, decisions: [] })

  return {
    initialized: true,
    root: rootAbs,
    modelDir,
    paths,
    name,
    sourceRoots,
  }
}

export function docItemList(doc, collection) {
  if (!isObject(doc)) return []
  const spec = typeof collection === 'string'
    ? DOC_COLLECTION_BY_KIND[collection] ?? DOC_COLLECTIONS.find((c) => c.path === collection)
    : collection
  if (!spec) return []
  return arr(doc[spec.path]).filter(isObject)
}

export function contextSummaries(model) {
  if (!model.initialized) return []
  return model.contexts.map((c) => {
    const doc = model.docs[c.id] ?? {}
    const counts = {}
    for (const spec of DOC_COLLECTIONS) counts[spec.kind] = docItemList(doc, spec).length
    return {
      id: c.id,
      name: c.name ?? c.id,
      subdomain: c.subdomain ?? '',
      description: c.description ?? '',
      owner: c.owner ?? '',
      status: c.status ?? '',
      tags: arr(c.tags),
      codeRoots: arr(c.codeRoots),
      evidence: arr(c.evidence),
      counts,
    }
  })
}

export function modelCounts(model) {
  const counts = {
    contexts: model.initialized ? model.contexts.length : 0,
    relationships: model.initialized ? model.relationships.length : 0,
    decisions: model.initialized ? model.decisions.length : 0,
  }
  for (const spec of DOC_COLLECTIONS) counts[spec.kind] = 0
  if (model.initialized) {
    for (const doc of Object.values(model.docs)) {
      for (const spec of DOC_COLLECTIONS) counts[spec.kind] += docItemList(doc, spec).length
    }
  }
  return counts
}

function normalizeEvidence(evidence) {
  if (!Array.isArray(evidence)) return []
  const out = []
  for (const entry of evidence) {
    if (typeof entry === 'string') out.push(entry)
    else if (isObject(entry) && typeof entry.path === 'string') out.push(entry)
  }
  return out
}

function evidencePathOf(entry) {
  const raw = typeof entry === 'string' ? entry : isObject(entry) ? entry.path : ''
  if (typeof raw !== 'string') return ''
  const trimmed = raw.trim()
  if (!trimmed || /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) return ''
  return trimmed.replace(/:\d+(?:\s*[-–]\s*\d+)?$/, '')
}

function evidenceExists(root, entry) {
  const p = evidencePathOf(entry)
  if (!p) return true
  return existsSync(path.resolve(root, p))
}

const ARRAY_FIELDS = {
  glossary: ['aliases', 'antiExamples'],
  aggregate: ['invariants', 'commands', 'events', 'services'],
  entity: ['identity', 'attributes'],
  valueObject: ['attributes'],
  domainEvent: ['payload'],
  service: ['operations'],
  repository: ['methods'],
  stateMachine: ['states', 'transitions', 'terminalStates'],
  useCase: ['steps', 'involves'],
  context: ['tags', 'codeRoots', 'evidence'],
  decision: ['evidence'],
}

export function validateModel(model) {
  const issues = []
  const add = (severity, code, message, extra = {}) => {
    issues.push({ severity, code, message, ...extra })
  }

  for (const issue of arr(model.loadErrors)) issues.push(issue)

  if (!model.initialized) {
    return {
      ok: false,
      errorCount: 1,
      warningCount: 0,
      issues: [{ severity: 'error', code: 'not-initialized', message: '模型尚未初始化。先调用 ddd_init 创建 .ddd/。' }],
      counts: modelCounts({ initialized: false, contexts: [], relationships: [], docs: {}, decisions: [] }),
      metrics: {},
    }
  }

  const contextIds = new Set()
  for (let i = 0; i < model.contexts.length; i++) {
    const c = model.contexts[i]
    if (!isObject(c)) { add('error', 'context-invalid', 'contexts.yaml 第 ' + (i + 1) + ' 个上下文不是对象。'); continue }
    const id = str(c.id)
    if (!id) add('error', 'context-id-missing', '第 ' + (i + 1) + ' 个上下文缺少 id。', { file: 'contexts.yaml' })
    else if (contextIds.has(id)) add('error', 'context-id-duplicate', '上下文 id 重复：' + id, { file: 'contexts.yaml', context: id })
    else contextIds.add(id)
    if (!str(c.name)) add('warning', 'context-name-missing', '上下文 ' + (id || '(无 id)') + ' 缺少 name。')
    if (c.subdomain && !SUBDOMAINS.includes(c.subdomain)) {
      add('warning', 'context-subdomain-unknown', '上下文 ' + id + ' 的 subdomain 应为 core / supporting / generic。')
    }
    if (c.status && !CONTEXT_STATUSES.includes(c.status)) {
      add('warning', 'context-status-unknown', '上下文 ' + id + ' 的 status 应为 draft / active / deprecated。')
    }
    if (!model.docs[id]) add('warning', 'context-doc-missing', '上下文 ' + id + ' 没有 contexts/' + id + '.yaml 模型文件。')
  }

  const docIds = Object.keys(model.docs)
  for (const docId of docIds) {
    if (!contextIds.has(docId)) add('warning', 'context-doc-orphan', '存在 contexts/' + docId + '.yaml，但 contexts.yaml 里没有这个上下文。', { file: 'contexts/' + docId + '.yaml' })
  }

  const relIds = new Set()
  for (let i = 0; i < model.relationships.length; i++) {
    const r = model.relationships[i]
    if (!isObject(r)) { add('error', 'relationship-invalid', 'relationships 第 ' + (i + 1) + ' 项不是对象。'); continue }
    const rid = str(r.id)
    if (!rid) add('warning', 'relationship-id-missing', '第 ' + (i + 1) + ' 条上下文关系缺少 id。')
    else if (relIds.has(rid)) add('error', 'relationship-id-duplicate', '上下文关系 id 重复：' + rid)
    else relIds.add(rid)
    if (!str(r.from)) add('error', 'relationship-from-missing', '上下文关系 ' + (rid || i + 1) + ' 缺少 from。')
    else if (!contextIds.has(r.from)) add('error', 'relationship-from-missing-context', '关系 ' + (rid || i + 1) + ' 的 from 指向不存在的上下文：' + r.from)
    if (!str(r.to)) add('error', 'relationship-to-missing', '上下文关系 ' + (rid || i + 1) + ' 缺少 to。')
    else if (!contextIds.has(r.to)) add('error', 'relationship-to-missing-context', '关系 ' + (rid || i + 1) + ' 的 to 指向不存在的上下文：' + r.to)
    if (r.pattern && !normalizePattern(r.pattern)) add('warning', 'relationship-pattern-unknown', '关系 ' + (rid || i + 1) + ' 的 pattern 不在 DDD 的常见模式中：' + r.pattern)
    for (const ev of normalizeEvidence(r.evidence)) {
      if (!evidenceExists(model.root, ev)) add('warning', 'evidence-missing', '关系 ' + rid + ' 的证据不存在：' + evidencePathOf(ev), { context: r.from, itemId: rid, kind: 'relationship' })
    }
  }

  const decIds = new Set()
  for (const d of model.decisions) {
    const id = str(d.id)
    if (!id) add('warning', 'decision-id-missing', 'decision 缺少 id。')
    else if (decIds.has(id)) add('error', 'decision-id-duplicate', 'decision id 重复：' + id)
    else decIds.add(id)
    if (d.context && !contextIds.has(d.context)) add('warning', 'decision-context-missing', '决策 ' + (id || '') + ' 指向不存在的上下文：' + d.context)
  }

  for (const [docId, doc] of Object.entries(model.docs)) {
    if (!isObject(doc)) continue
    if (doc.context !== undefined && doc.context !== docId) {
      add('error', 'context-doc-mismatch', 'contexts/' + docId + '.yaml 里的 context 写着 ' + JSON.stringify(doc.context) + '，与文件名不一致。', { context: docId })
    }
    for (const spec of DOC_COLLECTIONS) {
      if (doc[spec.path] !== undefined && !Array.isArray(doc[spec.path])) {
        add('error', 'collection-not-array', docId + ' 的 ' + spec.path + ' 必须是数组。', { context: docId })
      }
    }
  }

  for (const [docId, doc] of Object.entries(model.docs)) {
    if (!isObject(doc)) continue
    const byKind = {}
    for (const spec of DOC_COLLECTIONS) byKind[spec.kind] = docItemList(doc, spec)
    const sets = {}
    for (const spec of DOC_COLLECTIONS) sets[spec.kind] = new Set(byKind[spec.kind].map((item) => str(item.id)).filter(Boolean))

    for (const spec of DOC_COLLECTIONS) {
      for (const item of byKind[spec.kind]) {
        for (const field of ARRAY_FIELDS[spec.kind] || []) {
          if (item[field] !== undefined && !Array.isArray(item[field])) {
            add('error', 'field-not-array', docId + ' 的 ' + spec.kind + ' ' + (item.id || '(无 id)') + ' 的 ' + field + ' 必须是数组。', { context: docId, kind: spec.kind, itemId: item.id })
          }
        }
        if (item.evidence !== undefined && !Array.isArray(item.evidence)) {
          add('error', 'field-not-array', docId + ' 的 ' + spec.kind + ' ' + (item.id || '(无 id)') + ' 的 evidence 必须是数组。', { context: docId, kind: spec.kind, itemId: item.id })
        }
      }
    }

    for (const spec of DOC_COLLECTIONS) {
      const seen = new Set()
      for (let i = 0; i < byKind[spec.kind].length; i++) {
        const item = byKind[spec.kind][i]
        const id = str(item.id)
        if (!id) add('error', 'item-id-missing', docId + ' 的 ' + spec.kind + ' 第 ' + (i + 1) + ' 项缺少 id。', { context: docId })
        else if (seen.has(id)) add('error', 'item-id-duplicate', docId + ' 的 ' + spec.kind + ' 内 id 重复：' + id, { context: docId, kind: spec.kind, itemId: id })
        else seen.add(id)
        if (!str(item.name) && !str(item.term) && !str(item.statement)) {
          add('warning', 'item-name-missing', docId + ' 的 ' + spec.kind + ' ' + (id || '(无 id)') + ' 缺少 name。', { context: docId, kind: spec.kind, itemId: id })
        }
        if (['aggregate', 'entity', 'valueObject', 'domainEvent', 'command', 'service', 'policy', 'repository', 'factory', 'invariant', 'stateMachine', 'useCase', 'readModel'].includes(spec.kind) && item.status && !ITEM_STATUSES.includes(item.status)) {
          add('warning', 'item-status-unknown', docId + ' 的 ' + spec.kind + ' ' + id + ' 的 status 不在 proposed / accepted / deprecated 中。', { context: docId, kind: spec.kind, itemId: id })
        }
        const evs = normalizeEvidence(item.evidence)
        for (const ev of evs) {
          if (!evidenceExists(model.root, ev)) {
            add('warning', 'evidence-missing', docId + ' 的 ' + spec.kind + ' ' + (id || '(无 id)') + ' 的证据不存在：' + evidencePathOf(ev), { context: docId, kind: spec.kind, itemId: id })
          }
        }
      }
    }

    for (const g of byKind.glossary) {
      if (!str(g.term)) add('error', 'term-missing', docId + ' 的术语 ' + (g.id || '') + ' 缺少 term。', { context: docId, kind: 'glossary', itemId: g.id })
      if (!str(g.definition)) add('warning', 'term-definition-missing', docId + ' 的术语 ' + (g.term || g.id || '') + ' 缺少 definition。', { context: docId, kind: 'glossary', itemId: g.id })
    }
    const termsByText = new Map()
    for (const g of byKind.glossary) {
      const key = str(g.term).toLowerCase()
      if (!key) continue
      termsByText.set(key, (termsByText.get(key) ?? 0) + 1)
    }
    for (const [term, count] of termsByText) {
      if (count > 1) add('warning', 'term-duplicate', docId + ' 的术语名重复：' + term, { context: docId })
    }

    for (const a of byKind.aggregate) {
      const aid = a.id || '(无 id)'
      if (!str(a.name)) add('warning', 'aggregate-name-missing', docId + ' 的聚合 ' + aid + ' 缺少 name。', { context: docId, kind: 'aggregate', itemId: a.id })
      for (const ref of arr(a.invariants)) if (!sets.invariant.has(ref)) add('error', 'aggregate-invariant-ref', '聚合 ' + aid + ' 引用了不存在的不变量：' + ref, { context: docId, kind: 'aggregate', itemId: a.id })
      for (const ref of arr(a.commands)) if (!sets.command.has(ref)) add('error', 'aggregate-command-ref', '聚合 ' + aid + ' 引用了不存在的命令：' + ref, { context: docId, kind: 'aggregate', itemId: a.id })
      for (const ref of arr(a.events)) if (!sets.domainEvent.has(ref)) add('error', 'aggregate-event-ref', '聚合 ' + aid + ' 引用了不存在的领域事件：' + ref, { context: docId, kind: 'aggregate', itemId: a.id })
      for (const ref of arr(a.services)) if (!sets.service.has(ref)) add('error', 'aggregate-service-ref', '聚合 ' + aid + ' 引用了不存在的领域服务：' + ref, { context: docId, kind: 'aggregate', itemId: a.id })
      if (a.stateMachine && !sets.stateMachine.has(a.stateMachine)) add('error', 'aggregate-sm-ref', '聚合 ' + aid + ' 引用了不存在的状态机：' + a.stateMachine, { context: docId, kind: 'aggregate', itemId: a.id })
      if (a.repository && !sets.repository.has(a.repository)) add('error', 'aggregate-repo-ref', '聚合 ' + aid + ' 引用了不存在的仓储：' + a.repository, { context: docId, kind: 'aggregate', itemId: a.id })
      if (a.root) {
        const rootEntity = byKind.entity.find((e) => e.id === a.root)
        if (!rootEntity) add('error', 'aggregate-root-missing', '聚合 ' + aid + ' 的 root 指向不存在的实体：' + a.root, { context: docId, kind: 'aggregate', itemId: a.id })
        else if (rootEntity.aggregate && rootEntity.aggregate !== a.id) add('error', 'aggregate-root-mismatch', '聚合 ' + aid + ' 的 root 实体 ' + a.root + ' 归属于另一个聚合 ' + rootEntity.aggregate, { context: docId, kind: 'aggregate', itemId: a.id })
      } else if (!byKind.entity.some((e) => e.aggregate === a.id && e.isRoot === true)) {
        add('warning', 'aggregate-root-unspecified', '聚合 ' + aid + ' 没有 root，也没有 isRoot: true 的实体。', { context: docId, kind: 'aggregate', itemId: a.id })
      }
    }

    for (const e of byKind.entity) {
      if (e.aggregate && !sets.aggregate.has(e.aggregate)) add('error', 'entity-aggregate-ref', '实体 ' + (e.id || '') + ' 引用了不存在的聚合：' + e.aggregate, { context: docId, kind: 'entity', itemId: e.id })
      if (!e.aggregate) add('warning', 'entity-aggregate-missing', '实体 ' + (e.id || '') + ' 缺少 aggregate 归属。', { context: docId, kind: 'entity', itemId: e.id })
    }
    for (const vo of byKind.valueObject) {
      if (vo.aggregate && !sets.aggregate.has(vo.aggregate)) add('error', 'vo-aggregate-ref', '值对象 ' + (vo.id || '') + ' 引用了不存在的聚合：' + vo.aggregate, { context: docId, kind: 'valueObject', itemId: vo.id })
    }
    for (const ev of byKind.domainEvent) if (ev.aggregate && !sets.aggregate.has(ev.aggregate)) add('error', 'event-aggregate-ref', '事件 ' + (ev.id || '') + ' 引用了不存在的聚合：' + ev.aggregate, { context: docId, kind: 'domainEvent', itemId: ev.id })
    for (const cmd of byKind.command) if (cmd.aggregate && !sets.aggregate.has(cmd.aggregate)) add('error', 'command-aggregate-ref', '命令 ' + (cmd.id || '') + ' 引用了不存在的聚合：' + cmd.aggregate, { context: docId, kind: 'command', itemId: cmd.id })
    for (const sv of byKind.service) if (sv.aggregate && !sets.aggregate.has(sv.aggregate)) add('error', 'service-aggregate-ref', '服务 ' + (sv.id || '') + ' 引用了不存在的聚合：' + sv.aggregate, { context: docId, kind: 'service', itemId: sv.id })
    for (const repo of byKind.repository) if (repo.aggregate && !sets.aggregate.has(repo.aggregate)) add('error', 'repo-aggregate-ref', '仓储 ' + (repo.id || '') + ' 引用了不存在的聚合：' + repo.aggregate, { context: docId, kind: 'repository', itemId: repo.id })
    for (const f of byKind.factory) if (f.creates && !sets.aggregate.has(f.creates)) add('error', 'factory-creates-ref', '工厂 ' + (f.id || '') + ' 的 creates 指向不存在的聚合：' + f.creates, { context: docId, kind: 'factory', itemId: f.id })
    for (const p of byKind.policy) {
      if (p.when && !sets.domainEvent.has(p.when)) add('error', 'policy-when-ref', '策略 ' + (p.id || '') + ' 的 when 指向不存在的事件：' + p.when, { context: docId, kind: 'policy', itemId: p.id })
      if (p.then && !sets.command.has(p.then)) add('error', 'policy-then-ref', '策略 ' + (p.id || '') + ' 的 then 指向不存在的命令：' + p.then, { context: docId, kind: 'policy', itemId: p.id })
    }
    for (const inv of byKind.invariant) {
      if (!str(inv.statement)) add('error', 'invariant-statement-missing', '不变量 ' + (inv.id || '') + ' 缺少 statement。', { context: docId, kind: 'invariant', itemId: inv.id })
      if (inv.scope && !sets.aggregate.has(inv.scope)) add('warning', 'invariant-scope-ref', '不变量 ' + (inv.id || '') + ' 的 scope 不是本上下文的聚合 id：' + inv.scope, { context: docId, kind: 'invariant', itemId: inv.id })
    }
    for (const uc of byKind.useCase) {
      for (const ref of arr(uc.involves)) {
        const all = new Set(Object.values(sets).flatMap((s) => [...s]))
        if (!all.has(ref)) add('warning', 'usecase-involves-ref', '用例 ' + (uc.id || '') + ' 的 involves 指向不存在的模型项：' + ref, { context: docId, kind: 'useCase', itemId: uc.id })
      }
    }
    for (const sm of byKind.stateMachine) {
      const smid = sm.id || '(无 id)'
      const states = arr(sm.states)
      const stateIds = new Set()
      for (const st of states) {
        const sid = typeof st === 'string' ? st : str(st.id)
        if (sid) stateIds.add(sid)
      }
      if (states.length === 0) add('error', 'statemachine-no-states', '状态机 ' + smid + ' 没有 states。', { context: docId, kind: 'stateMachine', itemId: sm.id })
      if (sm.aggregate && !sets.aggregate.has(sm.aggregate)) add('error', 'statemachine-aggregate-ref', '状态机 ' + smid + ' 引用了不存在的聚合：' + sm.aggregate, { context: docId, kind: 'stateMachine', itemId: sm.id })
      if (sm.initialState && !stateIds.has(sm.initialState)) add('error', 'statemachine-initial-missing', '状态机 ' + smid + ' 的 initialState 不存在：' + sm.initialState, { context: docId, kind: 'stateMachine', itemId: sm.id })
      for (const t of arr(sm.transitions)) {
        if (!stateIds.has(t.from)) add('error', 'statemachine-transition-from', '状态机 ' + smid + ' 的 transition.from 不存在：' + t.from, { context: docId, kind: 'stateMachine', itemId: sm.id })
        if (!stateIds.has(t.to)) add('error', 'statemachine-transition-to', '状态机 ' + smid + ' 的 transition.to 不存在：' + t.to, { context: docId, kind: 'stateMachine', itemId: sm.id })
      }
      for (const term of arr(sm.terminalStates)) {
        if (!stateIds.has(term)) add('error', 'statemachine-terminal-missing', '状态机 ' + smid + ' 的 terminalStates 不存在：' + term, { context: docId, kind: 'stateMachine', itemId: sm.id })
      }
      if (sm.initialState && stateIds.has(sm.initialState)) {
        const reachable = new Set([sm.initialState])
        let changed = true
        while (changed) {
          changed = false
          for (const t of arr(sm.transitions)) {
            if (reachable.has(t.from) && stateIds.has(t.to) && !reachable.has(t.to)) { reachable.add(t.to); changed = true }
          }
        }
        for (const sid of stateIds) if (!reachable.has(sid)) add('warning', 'statemachine-unreachable', '状态机 ' + smid + ' 的状态不可达：' + sid, { context: docId, kind: 'stateMachine', itemId: sm.id })
      }
    }
  }

  let totalItems = 0
  let itemsWithEvidence = 0
  let termsTotal = 0
  let termsDefined = 0
  let aggTotal = 0
  let aggWithInvariant = 0
  let aggWithStateMachine = 0
  for (const doc of Object.values(model.docs)) {
    for (const spec of DOC_COLLECTIONS) {
      for (const item of docItemList(doc, spec)) {
        totalItems++
        if (normalizeEvidence(item.evidence).length > 0) itemsWithEvidence++
      }
    }
    for (const g of docItemList(doc, 'glossary')) { termsTotal++; if (str(g.definition)) termsDefined++ }
    for (const a of docItemList(doc, 'aggregate')) {
      aggTotal++
      if (arr(a.invariants).length > 0) aggWithInvariant++
      if (a.stateMachine) aggWithStateMachine++
    }
  }

  const errorCount = issues.filter((i) => i.severity === 'error').length
  const warningCount = issues.filter((i) => i.severity === 'warning').length
  const order = { error: 0, warning: 1 }
  issues.sort((a, b) => (order[a.severity] ?? 9) - (order[b.severity] ?? 9))

  return {
    ok: errorCount === 0,
    errorCount,
    warningCount,
    issues,
    counts: modelCounts(model),
    metrics: {
      termsTotal,
      termsDefined,
      aggTotal,
      aggWithInvariant,
      aggWithStateMachine,
      totalItems,
      itemsWithEvidence,
    },
  }
}

export function queryModel(model, args = {}) {
  if (!model.initialized) return { initialized: false }
  const kind = args.kind === undefined || args.kind === null || args.kind === ''
    ? null
    : normalizeKind(args.kind)
  if (args.kind && !kind) throw new ModelError('未知 kind：' + args.kind + '。可用：' + ALL_KINDS.join(', '))

  const contextId = str(args.context)
  const search = str(args.search).toLowerCase()
  const limit = Math.max(1, Math.min(500, Number(args.limit) || 50))
  const id = str(args.id)

  if (!kind && !contextId && !search && !id) {
    return { initialized: true, counts: modelCounts(model), contexts: contextSummaries(model) }
  }

  let items = []
  let contextInfo = null
  if (!kind) {
    const doc = contextId ? model.docs[contextId] : null
    if (contextId) contextInfo = model.contexts.find((c) => c.id === contextId) ?? null
    if (contextId && !doc) {
      return { ok: false, code: 'context-not-found', error: '找不到上下文 ' + contextId, contexts: contextSummaries(model) }
    }
    if (contextId) {
      const out = { context: contextInfo, doc }
      return { ok: true, ...out }
    }
  }

  if (kind === 'context') items = model.contexts.map((c) => ({ ...c }))
  else if (kind === 'relationship') items = model.relationships.map((r) => ({ ...r }))
  else if (kind === 'decision') items = model.decisions.map((d) => ({ ...d }))
  else if (kind) {
    const spec = DOC_COLLECTION_BY_KIND[kind]
    for (const [docId, doc] of Object.entries(model.docs)) {
      if (contextId && docId !== contextId) continue
      for (const item of docItemList(doc, spec)) {
        if (!('context' in item)) items.push({ ...item, context: docId })
        else items.push(item)
      }
    }
  } else {
    return { initialized: true, counts: modelCounts(model), contexts: contextSummaries(model) }
  }

  if (id) items = items.filter((x) => String(x.id ?? '') === id)
  if (search) {
    items = items.filter((x) => JSON.stringify(x).toLowerCase().includes(search))
  }
  const total = items.length
  const out = items.slice(0, limit)
  const response = {
    ok: true,
    kind: kind ?? 'context',
    total,
    truncated: total > out.length,
    items: out,
  }
  if (contextId) response.context = contextId
  return response
}

function slugIdBase(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
}

function uniqueId(base, occupied, prefix) {
  let stem = slugIdBase(base) || prefix
  let id = stem
  let n = 2
  while (occupied.has(id)) id = stem + '-' + n++
  return id
}

function collectUpsertItems(args) {
  const items = []
  if (Array.isArray(args.items)) {
    for (const raw of args.items) {
      if (!isObject(raw)) throw new ModelError('items 的每一项都必须是对象。')
      items.push({
        kind: raw.kind,
        context: raw.context,
        id: raw.id,
        data: raw.data,
        replace: raw.replace === true,
      })
    }
  }
  if (args.kind !== undefined || args.data !== undefined || args.id !== undefined) {
    items.push({ kind: args.kind, context: args.context, id: args.id, data: args.data, replace: args.replace === true })
  }
  if (items.length === 0) throw new ModelError('ddd_upsert 需要 kind + data，或 items 数组。')
  for (const item of items) {
    if (!isObject(item.data)) throw new ModelError('ddd_upsert 的 data 必须是对象。')
    if (!normalizeKind(item.kind)) throw new ModelError('未知 kind：' + item.kind + '。可用：' + ALL_KINDS.join(', '))
  }
  return items
}

export async function upsertEntries(root, args, options = {}) {
  const model = await loadModel(root, options)
  if (!model.initialized) throw new ModelError('模型尚未初始化。先调用 ddd_init 创建 .ddd/。', 'not-initialized')
  const entries = collectUpsertItems(args)
  const touchedDocs = new Set()
  let touchedContexts = false
  let touchedDecisions = false
  const applied = []

  for (const entry of entries) {
    const kind = normalizeKind(entry.kind)
    const data = { ...entry.data }
    const requestedId = str(entry.id)
    if (requestedId && data.id !== undefined && String(data.id) !== requestedId) {
      throw new ModelError('同一个条目的 id 参数和 data.id 不一致：' + requestedId + ' vs ' + data.id)
    }
    const incomingId = requestedId || str(data.id)

    if (kind === 'context') {
      const occupied = new Set(model.contexts.map((c) => String(c.id)))
      let id = incomingId
      if (!id) id = uniqueId(data.name || data.id, occupied, 'context')
      if (!id) throw new ModelError('context 需要 id 或 name。')
      const existing = model.contexts.find((c) => c.id === id)
      if (existing) {
        Object.assign(existing, data, { id })
        applied.push({ kind, id, action: 'updated' })
      } else {
        model.contexts.push({ ...data, id })
        applied.push({ kind, id, action: 'created' })
      }
      if (!model.docs[id]) {
        model.docs[id] = { version: MODEL_VERSION, context: id }
        touchedDocs.add(id)
      }
      touchedContexts = true
      continue
    }

    if (kind === 'relationship') {
      const occupied = new Set(model.relationships.map((r) => String(r.id)))
      const provisional = incomingId || str(data.id) || [data.from, data.to].filter(Boolean).join('--')
      const id = incomingId || uniqueId(provisional, occupied, 'rel')
      const existing = model.relationships.find((r) => r.id === id)
      if (existing) { Object.assign(existing, data, { id }); applied.push({ kind, id, action: 'updated' }) }
      else { model.relationships.push({ ...data, id }); applied.push({ kind, id, action: 'created' }) }
      touchedContexts = true
      continue
    }

    if (kind === 'decision') {
      const occupied = new Set(model.decisions.map((d) => String(d.id)))
      let id = incomingId || uniqueId(data.title, occupied, 'decision')
      if (!id) id = uniqueId('', occupied, 'decision')
      const existing = model.decisions.find((d) => d.id === id)
      if (existing) { Object.assign(existing, data, { id }); applied.push({ kind, id, action: 'updated' }) }
      else { model.decisions.push({ ...data, id }); applied.push({ kind, id, action: 'created' }) }
      touchedDecisions = true
      continue
    }

    const contextId = str(entry.context)
    if (!contextId) throw new ModelError(kind + ' 需要指定 context（所属限界上下文 id）。')
    if (!model.contexts.some((c) => c.id === contextId)) {
      throw new ModelError('上下文 ' + contextId + ' 不存在。先用 ddd_upsert kind=context 创建它。', 'context-not-found')
    }
    const spec = DOC_COLLECTION_BY_KIND[kind]
    let doc = model.docs[contextId]
    if (!doc) {
      doc = { version: MODEL_VERSION, context: contextId }
      model.docs[contextId] = doc
    }
    if (!Array.isArray(doc[spec.path])) doc[spec.path] = []
    const list = doc[spec.path]
    const occupied = new Set(list.map((x) => String(x.id)))
    let id = incomingId || str(data.id)
    if (!id) id = uniqueId(data.name || data.term || data.title || data.statement, occupied, spec.idPrefix)
    const existing = list.find((x) => x.id === id)
    if (existing) {
      if (entry.replace) {
        for (const key of Object.keys(existing)) delete existing[key]
        Object.assign(existing, data, { id })
      } else Object.assign(existing, data, { id })
      applied.push({ kind, context: contextId, id, action: 'updated' })
    } else {
      list.push({ ...data, id })
      applied.push({ kind, context: contextId, id, action: 'created' })
    }
    touchedDocs.add(contextId)
  }

  if (touchedContexts) {
    await writeYaml(model.paths.contexts, {
      version: MODEL_VERSION,
      contexts: model.contexts,
      relationships: model.relationships,
    })
  }
  for (const docId of touchedDocs) {
    await writeYaml(path.join(model.paths.contextsDir, docId + '.yaml'), {
      version: MODEL_VERSION,
      ...model.docs[docId],
      context: docId,
    })
  }
  if (touchedDecisions) {
    await writeYaml(model.paths.decisions, { version: MODEL_VERSION, decisions: model.decisions })
  }
  model.project.updatedAt = new Date().toISOString()
  await writeYaml(model.paths.project, model.project)

  const after = await loadModel(root, options)
  const validation = validateModel(after)
  return {
    ok: validation.ok,
    applied,
    errorCount: validation.errorCount,
    warningCount: validation.warningCount,
    issues: validation.issues.slice(0, 20),
  }
}

export async function deleteEntry(root, args, options = {}) {
  const model = await loadModel(root, options)
  if (!model.initialized) throw new ModelError('模型尚未初始化。', 'not-initialized')
  const kind = normalizeKind(args.kind)
  if (!kind) throw new ModelError('未知 kind：' + args.kind)
  const id = str(args.id)
  if (!id) throw new ModelError('ddd_delete 需要 id。')
  const contextId = str(args.context)
  let removed = null
  let touchedDoc = null
  let touchedContexts = false
  let touchedDecisions = false

  if (kind === 'context') {
    const idx = model.contexts.findIndex((c) => c.id === id)
    if (idx < 0) throw new ModelError('找不到上下文：' + id)
    const refs = model.relationships.filter((r) => r.from === id || r.to === id)
    if (refs.length > 0 && args.force !== true) {
      throw new ModelError('上下文 ' + id + ' 仍被 ' + refs.length + ' 条上下文关系引用；确认要删请传 force:true（会同时删除这些关系）。')
    }
    model.contexts.splice(idx, 1)
    model.relationships = model.relationships.filter((r) => r.from !== id && r.to !== id)
    delete model.docs[id]
    try { await unlink(path.join(model.paths.contextsDir, id + '.yaml')) } catch (error) { if (!error || error.code !== 'ENOENT') throw error }
    removed = { kind, id }
    touchedContexts = true
  } else if (kind === 'relationship') {
    const idx = model.relationships.findIndex((r) => r.id === id)
    if (idx < 0) throw new ModelError('找不到上下文关系：' + id)
    model.relationships.splice(idx, 1)
    removed = { kind, id }
    touchedContexts = true
  } else if (kind === 'decision') {
    const idx = model.decisions.findIndex((d) => d.id === id)
    if (idx < 0) throw new ModelError('找不到 decision：' + id)
    model.decisions.splice(idx, 1)
    removed = { kind, id }
    touchedDecisions = true
  } else {
    if (!contextId) throw new ModelError('删除 ' + kind + ' 需要传 context（所属上下文 id）。')
    const doc = model.docs[contextId]
    const spec = DOC_COLLECTION_BY_KIND[kind]
    if (!doc || !Array.isArray(doc[spec.path])) throw new ModelError('上下文 ' + contextId + ' 中找不到 ' + kind + '。')
    const idx = doc[spec.path].findIndex((x) => x.id === id)
    if (idx < 0) throw new ModelError('找不到 ' + contextId + ' / ' + kind + '：' + id)
    doc[spec.path].splice(idx, 1)
    touchedDoc = contextId
    removed = { kind, context: contextId, id }
  }

  if (touchedContexts) await writeYaml(model.paths.contexts, { version: MODEL_VERSION, contexts: model.contexts, relationships: model.relationships })
  if (touchedDoc) await writeYaml(path.join(model.paths.contextsDir, touchedDoc + '.yaml'), { version: MODEL_VERSION, ...model.docs[touchedDoc], context: touchedDoc })
  if (touchedDecisions) await writeYaml(model.paths.decisions, { version: MODEL_VERSION, decisions: model.decisions })
  model.project.updatedAt = new Date().toISOString()
  await writeYaml(model.paths.project, model.project)

  const after = await loadModel(root, options)
  const validation = validateModel(after)
  return { ok: validation.ok, removed, errorCount: validation.errorCount, warningCount: validation.warningCount, issues: validation.issues.slice(0, 20) }
}

export function validationSummary(validation) {
  return {
    ok: validation.ok,
    errorCount: validation.errorCount,
    warningCount: validation.warningCount,
    counts: validation.counts,
    metrics: validation.metrics,
    issues: validation.issues.slice(0, 50),
    issueTotal: validation.issues.length,
  }
}

export function snapshotOf(model) {
  if (!model.initialized) return { initialized: false }
  const validation = validateModel(model)
  return {
    initialized: true,
    project: model.project,
    contexts: contextSummaries(model),
    relationships: model.relationships,
    decisions: model.decisions,
    docs: model.docs,
    counts: validation.counts,
    metrics: validation.metrics,
    validation: validationSummary(validation),
  }
}
