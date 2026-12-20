import { execFileSync } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { DOC_COLLECTIONS, loadModel, validateModel, validationSummary } from './model.js'

const MAX_BUFFER = 64 * 1024 * 1024
const IGNORED_FIELDS = new Set(['createdAt', 'updatedAt'])

function gitTry(cwd, args) {
  try {
    const out = execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', maxBuffer: MAX_BUFFER, stdio: ['ignore', 'pipe', 'pipe'] })
    return { ok: true, out: out.trim() }
  } catch (error) {
    return { ok: false, out: '', stderr: String((error && error.stderr) || (error && error.message) || error).trim() }
  }
}

function relativeModelPath(repoRoot, workspacePath, modelDir) {
  let repo = repoRoot
  let ws = workspacePath
  try { repo = realpathSync(repoRoot) } catch (e) {}
  try { ws = realpathSync(workspacePath) } catch (e) {}
  const p = path.relative(repo, path.resolve(ws, modelDir || '.ddd')).split(path.sep).join('/')
  return p.replace(/\/+$/, '')
}

export function gitOverview(workspacePath, modelDir = '.ddd') {
  const top = gitTry(workspacePath, ['rev-parse', '--show-toplevel'])
  if (!top.ok) return { ok: true, isGit: false, message: '当前工作区不是 Git 仓库' }
  const repoRoot = top.out
  const branchR = gitTry(repoRoot, ['rev-parse', '--abbrev-ref', 'HEAD'])
  const branch = branchR.ok ? branchR.out : ''
  const h = gitTry(repoRoot, ['log', '-1', '--format=%H%x09%h%x09%cI%x09%s', 'HEAD'])
  const hp = h.out.split('\t')
  const head = h.ok ? { hash: hp[0] || '', short: hp[1] || '', date: hp[2] || '', subject: hp[3] || '' } : null
  const modelRel = relativeModelPath(repoRoot, workspacePath, modelDir)
  const tagLines = gitTry(repoRoot, ['tag', '--merged', 'HEAD', '--sort=-creatordate'])
  const names = tagLines.ok ? tagLines.out.split('\n').map(function (s) { return s.trim() }).filter(Boolean).slice(0, 60) : []
  const tags = names.map(function (name) {
    const t = gitTry(repoRoot, ['log', '-1', '--format=%H%x09%h%x09%cI%x09%s', name])
    const p = t.out.split('\t')
    return { name: name, commit: p[0] || '', short: p[1] || '', date: p[2] || '', subject: p[3] || '' }
  })
  const dirty = gitTry(repoRoot, ['status', '--porcelain', '--', modelRel])
  const dirtyCount = dirty.ok ? dirty.out.split('\n').filter(Boolean).length : 0
  return { ok: true, isGit: true, repoRoot, branch, head, modelRel, tags, defaultTag: (tags[0] || {}).name || '', dirtyCount }
}

async function loadModelAtTree(repoRoot, modelRel, rev) {
  const list = gitTry(repoRoot, ['ls-tree', '-r', '--name-only', '-z', rev, '--', modelRel])
  if (!list.ok) throw new Error('无法读取 tag 的模型树：' + list.stderr)
  const files = list.out.split('\0').filter(Boolean)
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'dsh-ddd-gitdiff-'))
  try {
    const prefix = modelRel.replace(/\/+$/, '') + '/'
    for (const file of files) {
      if (!file.startsWith(prefix)) continue
      const rel = file.slice(prefix.length)
      if (!rel || rel.split('/').includes('..')) continue
      const buf = execFileSync('git', ['-C', repoRoot, 'show', rev + ':' + file], { maxBuffer: MAX_BUFFER })
      const dest = path.join(tmp, rel)
      await mkdir(path.dirname(dest), { recursive: true })
      await writeFile(dest, buf)
    }
    return await loadModel(tmp, { modelDir: '.' })
  } finally {
    await rm(tmp, { recursive: true, force: true })
  }
}

function canon(value) {
  if (Array.isArray(value)) return value.map(canon)
  if (value && typeof value === 'object') {
    const out = {}
    for (const key of Object.keys(value).sort()) out[key] = canon(value[key])
    return out
  }
  return value
}

function sameValue(a, b) {
  try { return JSON.stringify(canon(a)) === JSON.stringify(canon(b)) } catch (e) { return a === b }
}

function briefValue(v) {
  if (typeof v === 'string') return v.length > 160 ? v.slice(0, 159) + '…' : v
  if (Array.isArray(v)) {
    const names = v.map(function (x) {
      if (x && typeof x === 'object') return x.name || x.term || x.id || x.title || x.statement || ''
      return String(x)
    }).filter(Boolean)
    if (names.length) return names.join(', ')
    try { return JSON.stringify(v).slice(0, 160) } catch (e) { return '' }
  }
  if (v === null || v === undefined) return ''
  try { return JSON.stringify(v).slice(0, 160) } catch (e) { return String(v) }
}

function fieldChangesOf(a, b) {
  const aObj = a && typeof a === 'object' ? a : {}
  const bObj = b && typeof b === 'object' ? b : {}
  const keys = Array.from(new Set(Object.keys(aObj).concat(Object.keys(bObj)))).sort()
  const out = []
  for (const key of keys) {
    if (key === 'id' || IGNORED_FIELDS.has(key)) continue
    if (sameValue(aObj[key], bObj[key])) continue
    out.push({ field: key, before: briefValue(aObj[key]), after: briefValue(bObj[key]) })
  }
  return out
}

function indexItems(list) {
  const map = new Map()
  const arr = Array.isArray(list) ? list : []
  for (let i = 0; i < arr.length; i++) {
    const item = arr[i]
    if (!item || typeof item !== 'object') continue
    const id = String(item.id || item.name || item.term || item.title || ('__item_' + i))
    let key = id
    let n = 1
    while (map.has(key)) { key = id + '#' + n; n += 1 }
    map.set(key, { id: item.id ? String(item.id) : '', item: item })
  }
  return map
}

function displayName(kind, item) {
  if (!item) return ''
  return String(item.term || item.name || item.title || item.statement || item.id || '')
}

function contextNames(model) {
  const m = new Map()
  for (const c of (model.contexts || [])) if (c && c.id) m.set(String(c.id), String(c.name || c.id))
  return m
}

export function diffModels(base, cur) {
  const changes = []
  const ctxB = new Map((base.contexts || []).filter(Boolean).map(function (c) { return [String(c.id), c] }))
  const ctxC = new Map((cur.contexts || []).filter(Boolean).map(function (c) { return [String(c.id), c] }))
  const names = contextNames(cur)
  for (const [id, name] of contextNames(base)) if (!names.has(id)) names.set(id, name)
  const allCtx = Array.from(new Set(Array.from(ctxC.keys()).concat(Array.from(ctxB.keys()))))

  for (const cid of allCtx) {
    const b = ctxB.get(cid), c = ctxC.get(cid)
    if (!b && c) {
      changes.push({ scope: 'context', contextId: cid, contextName: c.name || cid, kind: 'context', id: cid, name: c.name || cid, action: 'added', fields: [], fieldChanges: [] })
    } else if (b && !c) {
      changes.push({ scope: 'context', contextId: cid, contextName: b.name || cid, kind: 'context', id: cid, name: b.name || cid, action: 'removed', fields: [], fieldChanges: [] })
    } else if (b && c) {
      const fcs = fieldChangesOf(b, c)
      if (fcs.length) changes.push({ scope: 'context', contextId: cid, contextName: c.name || cid, kind: 'context', id: cid, name: c.name || cid, action: 'modified', fields: fcs.map(function (x) { return x.field }), fieldChanges: fcs })
    }

    for (const spec of DOC_COLLECTIONS) {
      const bm = indexItems(base.docs && base.docs[cid] && base.docs[cid][spec.path])
      const cm = indexItems(cur.docs && cur.docs[cid] && cur.docs[cid][spec.path])
      const keys = Array.from(new Set(Array.from(bm.keys()).concat(Array.from(cm.keys()))))
      for (const key of keys) {
        const bIt = bm.get(key), cIt = cm.get(key)
        const baseItem = bIt && bIt.item, curItem = cIt && cIt.item
        const id = (cIt && cIt.id) || (bIt && bIt.id) || ''
        const name = displayName(spec.kind, curItem || baseItem)
        const common = { scope: 'item', contextId: cid, contextName: names.get(cid) || cid, kind: spec.kind, id: id, name: name }
        if (!bIt && cIt) changes.push(Object.assign({}, common, { action: 'added', fields: [], fieldChanges: [] }))
        else if (bIt && !cIt) changes.push(Object.assign({}, common, { action: 'removed', fields: [], fieldChanges: [] }))
        else if (bIt && cIt) {
          const fcs = fieldChangesOf(baseItem, curItem)
          if (fcs.length) changes.push(Object.assign({}, common, { action: 'modified', fields: fcs.map(function (x) { return x.field }), fieldChanges: fcs }))
        }
      }
    }
  }

  function diffGlobal(kind, scope, bList, cList, describe) {
    const bm = indexItems(bList), cm = indexItems(cList)
    const keys = Array.from(new Set(Array.from(bm.keys()).concat(Array.from(cm.keys()))))
    for (const key of keys) {
      const bIt = bm.get(key), cIt = cm.get(key)
      const bi = bIt && bIt.item, ci = cIt && cIt.item
      const item = ci || bi || {}
      const id = (cIt && cIt.id) || (bIt && bIt.id) || ''
      const ctxId = item.context ? String(item.context) : (kind === 'relationship' ? String(item.from || '') : '')
      const common = { scope: scope, contextId: ctxId, contextName: names.get(ctxId) || '', kind: kind, id: id, name: describe(item) }
      if (!bIt && cIt) changes.push(Object.assign({}, common, { action: 'added', fields: [], fieldChanges: [] }))
      else if (bIt && !cIt) changes.push(Object.assign({}, common, { action: 'removed', fields: [], fieldChanges: [] }))
      else if (bIt && cIt) {
        const fcs = fieldChangesOf(bi, ci)
        if (fcs.length) changes.push(Object.assign({}, common, { action: 'modified', fields: fcs.map(function (x) { return x.field }), fieldChanges: fcs }))
      }
    }
  }

  diffGlobal('relationship', 'relationship', base.relationships, cur.relationships, function (r) {
    if (!r) return ''
    return (names.get(String(r.from || '')) || r.from || '') + ' → ' + (names.get(String(r.to || '')) || r.to || '')
  })
  diffGlobal('decision', 'decision', base.decisions, cur.decisions, function (d) { return d.title || d.id || '' })

  const contextStats = []
  const groups = new Map()
  for (const ch of changes) {
    if (!ch.contextId) continue
    if (!groups.has(ch.contextId)) groups.set(ch.contextId, { contextId: ch.contextId, contextName: ch.contextName || ch.contextId, added: 0, modified: 0, removed: 0, total: 0 })
    const g = groups.get(ch.contextId)
    g[ch.action] += 1
    g.total += 1
  }
  for (const g of groups.values()) contextStats.push(g)
  contextStats.sort(function (a, b) { return b.total - a.total || a.contextName.localeCompare(b.contextName) })

  const summary = { added: 0, modified: 0, removed: 0, total: changes.length, contexts: contextStats.length }
  for (const ch of changes) summary[ch.action] += 1
  return { changes: changes, summary: summary, contextStats: contextStats }
}

function collectStringRefs(value, via, out) {
  if (value === null || value === undefined) return
  if (typeof value === 'string') { out.push({ value: value, via: via }); return }
  if (Array.isArray(value)) { for (let i = 0; i < value.length; i++) collectStringRefs(value[i], via + '.' + i, out); return }
  if (typeof value === 'object') { for (const k of Object.keys(value)) collectStringRefs(value[k], k, out) }
}

function makeRefGraph(model) {
  const nodes = new Map()
  const byCtxId = new Map()
  for (const c of (model.contexts || [])) {
    if (!c || !c.id) continue
    const doc = (model.docs && model.docs[c.id]) || {}
    for (const spec of DOC_COLLECTIONS) {
      for (const item of (doc[spec.path] || [])) {
        if (!item || typeof item !== 'object' || !item.id) continue
        const node = { key: c.id + '|' + spec.kind + '|' + item.id, contextId: c.id, contextName: c.name || c.id, kind: spec.kind, kindLabel: spec.label, id: String(item.id), name: displayName(spec.kind, item), raw: item }
        nodes.set(node.key, node)
        const idKey = c.id + '|' + item.id
        if (!byCtxId.has(idKey)) byCtxId.set(idKey, [])
        byCtxId.get(idKey).push(node)
      }
    }
  }
  const outMap = new Map(), inMap = new Map()
  function push(map, key, edge) { if (!map.has(key)) map.set(key, []); map.get(key).push(edge) }
  for (const node of nodes.values()) {
    const refs = []
    collectStringRefs(node.raw, '', refs)
    for (const ref of refs) {
      if (!ref.value || ref.value === node.id) continue
      const targets = byCtxId.get(node.contextId + '|' + ref.value)
      if (!targets) continue
      for (const tgt of targets) {
        if (tgt.key === node.key) continue
        push(outMap, node.key, { to: tgt.key, via: ref.via })
        push(inMap, tgt.key, { from: node.key, via: ref.via })
      }
    }
  }
  return { nodes: nodes, outMap: outMap, inMap: inMap }
}

function buildImpacts(model, changes) {
  const graph = makeRefGraph(model)
  const changed = new Set()
  for (const ch of changes) if (ch.scope === 'item') changed.add(ch.contextId + '|' + ch.kind + '|' + ch.id)
  const found = new Map()
  for (const ch of changes) {
    if (ch.scope !== 'item' || ch.action === 'removed') continue
    const sourceKey = ch.contextId + '|' + ch.kind + '|' + ch.id
    const source = graph.nodes.get(sourceKey)
    if (!source) continue
    for (const edge of (graph.outMap.get(sourceKey) || [])) {
      if (changed.has(edge.to)) continue
      const tgt = graph.nodes.get(edge.to)
      if (!tgt) continue
      if (!found.has(edge.to)) found.set(edge.to, { contextId: tgt.contextId, contextName: tgt.contextName, kind: tgt.kind, id: tgt.id, name: tgt.name, direction: 'outgoing', via: edge.via, from: { kind: ch.kind, id: ch.id, name: ch.name } })
    }
    for (const edge of (graph.inMap.get(sourceKey) || [])) {
      if (changed.has(edge.from)) continue
      const tgt = graph.nodes.get(edge.from)
      if (!tgt) continue
      if (!found.has(edge.from)) found.set(edge.from, { contextId: tgt.contextId, contextName: tgt.contextName, kind: tgt.kind, id: tgt.id, name: tgt.name, direction: 'incoming', via: edge.via, from: { kind: ch.kind, id: ch.id, name: ch.name } })
    }
  }
  return Array.from(found.values()).slice(0, 120)
}

function buildContracts(model, changes) {
  const touched = new Set(changes.map(function (c) { return c.contextId }).filter(Boolean))
  const names = contextNames(model)
  const out = []
  for (const r of (model.relationships || [])) {
    if (!r || !touched.has(String(r.from)) && !touched.has(String(r.to))) continue
    out.push({ from: r.from, fromName: names.get(String(r.from)) || r.from, to: r.to, toName: names.get(String(r.to)) || r.to, pattern: r.pattern || '', description: r.description || '' })
  }
  return out
}

function buildChecks(model, changes, validation, includeWorktree, dirtyCount) {
  const checks = []
  if (validation.errorCount > 0) checks.push({ level: 'error', text: '当前模型校验有 ' + validation.errorCount + ' 个错误' })
  else if (validation.warningCount > 0) checks.push({ level: 'warn', text: '当前模型校验有 ' + validation.warningCount + ' 个警告' })
  else checks.push({ level: 'ok', text: '当前模型校验通过' })

  const keys = new Set(changes.filter(function (c) { return c.scope === 'item' }).map(function (c) { return c.contextId + '|' + c.kind + '|' + c.id }))
  const structural = ['attributes', 'identity', 'invariants', 'stateMachine', 'commands', 'events', 'services', 'repository', 'root']
  for (const ch of changes) {
    if (ch.scope !== 'item' || ch.kind !== 'aggregate' || ch.action !== 'modified') continue
    if (!ch.fields.some(function (f) { return structural.includes(f) })) continue
    const agg = (model.docs && model.docs[ch.contextId] && (model.docs[ch.contextId].aggregates || []).find(function (a) { return String(a.id) === String(ch.id) }))
    if (!agg) continue
    const gap = []
    const invGap = (agg.invariants || []).filter(function (id) { return !keys.has(ch.contextId + '|invariant|' + id) })
    if (invGap.length) gap.push(invGap.length + ' 条不变量')
    if (agg.stateMachine && !keys.has(ch.contextId + '|stateMachine|' + agg.stateMachine)) gap.push('状态机')
    const cmdGap = (agg.commands || []).filter(function (id) { return !keys.has(ch.contextId + '|command|' + id) })
    if (cmdGap.length) gap.push(cmdGap.length + ' 个命令')
    const evGap = (agg.events || []).filter(function (id) { return !keys.has(ch.contextId + '|domainEvent|' + id) })
    if (evGap.length) gap.push(evGap.length + ' 个事件')
    if (gap.length) checks.push({ level: 'warn', contextId: ch.contextId, kind: ch.kind, id: ch.id, text: '聚合「' + (ch.name || ch.id) + '」改了结构字段，但 ' + gap.join('、') + ' 不在本次增量中，请确认是否需要同步' })
  }
  if (includeWorktree && dirtyCount > 0) checks.push({ level: 'info', text: '包含当前工作区的未提交修改（' + dirtyCount + ' 个文件）' })
  return checks
}

export async function gitModelDiff(workspacePath, options = {}) {
  const modelDir = options.modelDir || '.ddd'
  const overview = gitOverview(workspacePath, modelDir)
  if (!overview.isGit) return { ok: false, code: 'not-git', error: overview.message }
  const tag = String(options.tag || '')
  if (!tag || tag.startsWith('-')) return { ok: false, code: 'bad-tag', error: '需要指定一个有效的版本 tag' }
  const verify = gitTry(overview.repoRoot, ['rev-parse', '--verify', tag + '^{commit}'])
  if (!verify.ok) return { ok: false, code: 'bad-tag', error: '找不到这个 tag：' + tag }
  const baseCommit = verify.out
  const anc = gitTry(overview.repoRoot, ['merge-base', '--is-ancestor', baseCommit, 'HEAD'])
  if (!anc.ok) return { ok: false, code: 'not-ancestor', error: '该 tag 不是当前分支的祖先，不能比较' }
  const includeWorktree = options.includeWorktree !== false
  const baseModel = await loadModelAtTree(overview.repoRoot, overview.modelRel, baseCommit)
  if (!baseModel.initialized) return { ok: false, code: 'no-base-model', error: '该 tag 中还没有 .ddd 模型' }
  const currentModel = includeWorktree ? await loadModel(workspacePath, { modelDir: modelDir }) : await loadModelAtTree(overview.repoRoot, overview.modelRel, 'HEAD')
  if (!currentModel.initialized) return { ok: false, code: 'no-head-model', error: '当前分支中没有 .ddd 模型' }
  const d = diffModels(baseModel, currentModel)
  const validation = validateModel(currentModel)
  const impacts = buildImpacts(currentModel, d.changes)
  const contracts = buildContracts(currentModel, d.changes)
  const checks = buildChecks(currentModel, d.changes, validation, includeWorktree, overview.dirtyCount || 0)

  const commitLog = gitTry(overview.repoRoot, ['log', '--format=%H%x09%h%x09%cI%x09%an%x09%s', baseCommit + '..HEAD'])
  const commits = commitLog.ok ? commitLog.out.split('\n').filter(Boolean).slice(0, 30).map(function (line) {
    const p = line.split('\t')
    return { hash: p[0] || '', short: p[1] || '', date: p[2] || '', author: p[3] || '', subject: p[4] || '' }
  }) : []
  const diffArgs = ['diff', '--name-status', '-M', baseCommit]
  if (!includeWorktree) diffArgs.push('HEAD')
  diffArgs.push('--', overview.modelRel)
  const fileDiff = gitTry(overview.repoRoot, diffArgs)
  const files = fileDiff.ok ? fileDiff.out.split('\n').filter(Boolean).map(function (line) {
    const p = line.split('\t')
    return { status: p[0] || '', path: p[p.length - 1] || '', oldPath: p.length > 2 ? p[1] : '' }
  }).filter(function (f) { return /\.ya?ml$/i.test(f.path || '') }) : []
  const tagInfo = (overview.tags.find(function (t) { return t.name === tag }) || { name: tag, commit: baseCommit, short: baseCommit.slice(0, 7) })
  return {
    ok: true,
    tag: tag,
    base: { tag: tag, commit: baseCommit, short: tagInfo.short || baseCommit.slice(0, 7), date: tagInfo.date || '', subject: tagInfo.subject || '' },
    head: { branch: overview.branch, hash: overview.head ? overview.head.hash : '', short: overview.head ? overview.head.short : '' },
    includeWorktree: includeWorktree,
    commits: commits,
    files: files,
    summary: Object.assign({}, d.summary, { commits: commits.length, files: files.length }),
    contextStats: d.contextStats,
    changes: d.changes,
    impacts: impacts,
    contracts: contracts,
    checks: checks,
    validation: validationSummary(validation),
    dirtyCount: overview.dirtyCount || 0,
  }
}

export function gitWorktrees(workspacePath) {
  const top = gitTry(workspacePath, ['rev-parse', '--show-toplevel'])
  if (!top.ok) return []
  const listing = gitTry(top.out, ['worktree', 'list', '--porcelain'])
  if (!listing.ok) return []
  return listing.out.split('\n\n').map(function (block) {
    const rec = { path: '', branch: '', head: '', bare: false, detached: false, locked: false, prunable: false }
    for (const line of block.split('\n')) {
      const i = line.indexOf(' ')
      const key = i < 0 ? line : line.slice(0, i)
      const value = i < 0 ? '' : line.slice(i + 1)
      if (key === 'worktree') rec.path = value
      else if (key === 'HEAD') rec.head = value
      else if (key === 'branch') rec.branch = value.replace(/^refs\/heads\//, '')
      else if (key === 'bare') rec.bare = true
      else if (key === 'detached') rec.detached = true
      else if (key === 'locked') rec.locked = true
      else if (key === 'prunable') rec.prunable = true
    }
    return rec.path ? rec : null
  }).filter(Boolean)
}
