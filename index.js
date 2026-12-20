/**
 * DSH DDD modeler — host half.
 *
 * Registers ddd_* tools, a small prompt section, and the read-only HTTP API
 * consumed by client.js' "DDD 建模台" main panel.
 */
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  ALL_KINDS, MODEL_VERSION, ModelError, contextSummaries, deleteEntry, docItemList, initModel, loadModel,
  modelCounts, queryModel, snapshotOf, upsertEntries, validateModel, validationSummary,
} from './lib/model.js'
import { gitOverview, gitModelDiff, gitWorktrees } from './lib/gitdiff.js'
import { scanSource, gapsFromModel } from './lib/scan.js'

export const name = 'ddd-modeler'
export const inject = ['tools']

const API_PREFIX = '/ddd-modeler/api'
const COMPANION_SKILL_FILE = fileURLToPath(new URL('./skills/ddd-model-from-code/SKILL.md', import.meta.url))
const COMPANION_SKILL_DESCRIPTION = 'Use when the user wants to bootstrap, reconstruct, or fill in a DDD domain model from an existing code repository: bounded contexts, ubiquitous language, aggregates, invariants, state machines, commands, domain events and policies.'
const COMPANION_SKILL_WHEN_TO_USE = '用户要求基于已有代码仓建立、还原或补齐 .ddd 领域模型，或需要代码证据式复核已有模型时使用。'

function companionSkillBody() {
  const raw = readFileSync(COMPANION_SKILL_FILE, 'utf8')
  if (raw.startsWith('---\n')) {
    const end = raw.indexOf('\n---\n', 3)
    if (end >= 0) return raw.slice(end + 5).trimStart()
  }
  return raw
}

const PROMPT_SECTION = [
  '## DDD modeler',
  '',
  'A DDD domain model may live in this repository under .ddd/ (YAML files are the source of truth; the DDD modeler panel is a read-only visual view).',
  'When the user asks for domain modeling, bounded contexts, ubiquitous language, aggregates, invariants, DDD reviews, or domain-driven design decisions, use the ddd_* tools:',
  '1. Call ddd_status first. Use ddd_init only when no model exists.',
  '2. Use ddd_query to read the model and ddd_scan to collect code evidence; do not guess facts the code or user has not supported.',
  '3. Use ddd_upsert / ddd_delete to edit. Attach evidence as {path, symbol?, line?, note?}; leave uncertain items status: proposed and let the human accept them.',
  '4. Run ddd_validate after every change.',
  'Never silently overwrite accepted facts. Prefer a few accepted, evidence-backed concepts over a huge unverified model.',
].join('\n')

const PARAMS = {
  empty: { type: 'object', properties: {}, additionalProperties: false },
  query: {
    type: 'object',
    properties: {
      kind: { type: 'string', enum: ALL_KINDS, description: '模型类型；省略时：无 context 返回总览，有 context 返回该上下文完整文档' },
      context: { type: 'string', description: '限界上下文 id' },
      id: { type: 'string', description: '条目 id（按 id 精确过滤）' },
      search: { type: 'string', description: '在条目 JSON 内做不区分大小写的子串搜索' },
      limit: { type: 'integer', description: '最多返回条数，默认 50，最大 500' },
    },
    additionalProperties: false,
  },
  upsert: {
    type: 'object',
    properties: {
      kind: { type: 'string', enum: ALL_KINDS, description: '单条 upsert 的模型类型' },
      context: { type: 'string', description: '所属上下文 id；kind=context/relationship/decision 时不需要' },
      id: { type: 'string', description: '指定 id（已有则更新，否则新建）；省略可由 name/term 生成' },
      data: { type: 'object', additionalProperties: true, description: '条目的字段；默认与已有条目浅合并，只传要写的字段' },
      replace: { type: 'boolean', description: 'true 时整条替换（只保留 data 中的字段），默认 false 为浅合并' },
      items: {
        type: 'array',
        description: '批量写：每项 {kind, context?, id?, data, replace?}；可一次创建多个模型条目',
        items: {
          type: 'object',
          properties: {
            kind: { type: 'string', enum: ALL_KINDS },
            context: { type: 'string' },
            id: { type: 'string' },
            data: { type: 'object', additionalProperties: true },
            replace: { type: 'boolean' },
          },
          required: ['kind', 'data'],
          additionalProperties: false,
        },
      },
    },
    additionalProperties: false,
  },
  delete: {
    type: 'object',
    properties: {
      kind: { type: 'string', enum: ALL_KINDS, description: '模型类型' },
      context: { type: 'string', description: '所属上下文 id；删除 context/relationship/decision 时不需要' },
      id: { type: 'string', description: '要删除的条目 id' },
      force: { type: 'boolean', description: '删除 context 时同时删除引用它的 relationships；默认 false 会拒绝' },
    },
    required: ['kind', 'id'],
    additionalProperties: false,
  },
  validate: {
    type: 'object',
    properties: {
      limit: { type: 'integer', description: '最多列出多少条 issue，默认 50' },
    },
    additionalProperties: false,
  },
  scan: {
    type: 'object',
    properties: {
      mode: { type: 'string', enum: ['symbols', 'coupling', 'gaps'], description: 'symbols=候选符号（默认）；coupling=目录耦合；gaps=模型缺口' },
      scope: { type: 'string', description: '相对仓库根的扫描目录，如 src/order；省略时用 sourceRoots 或 context.codeRoots' },
      context: { type: 'string', description: '按该上下文 codeRoots 限定扫描范围（kind/relationship 用它时先看 context 的 codeRoots）' },
      query: { type: 'string', description: '按符号名或文件路径做子串过滤' },
      limit: { type: 'integer', description: '返回条数，默认 60，最大 200' },
    },
    additionalProperties: false,
  },
}

function textBlocks(value) {
  return [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }]
}

function outputFor(description) {
  return {
    schema: { type: 'object', additionalProperties: true },
    render: (_args, value) => textBlocks(value),
  }
}

function failure(error) {
  if (error instanceof ModelError) return { ok: false, code: error.code, error: error.message }
  return { ok: false, error: error instanceof Error ? error.message : String(error) }
}

async function guard(fn) {
  try {
    const value = await fn()
    // DSH tool results require lossless JSON; undefined object fields are not.
    return value === undefined ? null : JSON.parse(JSON.stringify(value))
  } catch (error) { return failure(error) }
}

async function rootOf(ctx, exec) {
  try {
    const wd = ctx.get('workingDirectory')
    if (wd && typeof wd.ensure === 'function' && exec && exec.agent) {
      const cwd = await wd.ensure(exec.agent, exec.signal)
      if (cwd) return cwd
    }
  } catch {
    // Fall through to the host working directory when the optional service is unavailable.
  }
  return process.cwd()
}

function makeStatus(root, modelDir, model) {
  if (!model.initialized) {
    return {
      initialized: false,
      modelDir,
      hint: '这个仓库还没有 DDD 模型。调用 ddd_init 初始化 .ddd/，然后用 ddd_upsert kind=context 创建第一个限界上下文。',
    }
  }
  const validation = validateModel(model)
  return {
    initialized: true,
    modelDir,
    project: { name: model.project.name, description: model.project.description ?? '', sourceRoots: model.project.sourceRoots ?? [] },
    counts: modelCounts(model),
    contexts: contextSummaries(model).map((c) => ({ id: c.id, name: c.name, subdomain: c.subdomain, counts: c.counts })),
    validation: { ok: validation.ok, errorCount: validation.errorCount, warningCount: validation.warningCount, metrics: validation.metrics },
    topIssues: validation.issues.slice(0, 10),
  }
}

export function apply(ctx, config = {}) {
  const modelDir = typeof config.modelDir === 'string' && config.modelDir.trim() ? config.modelDir.trim() : '.ddd'
  const options = { modelDir }

  ctx.effect(() => ctx.tools.register({
    name: 'ddd_status',
    description: '查看当前仓库的 DDD 模型状态：是否已初始化、各模型计数、上下文和校验问题。开始任何建模或审查前先调用。',
    parameters: PARAMS.empty,
    output: outputFor('DDD 模型状态'),
    async execute(_args, exec) {
      return guard(async () => {
        const root = await rootOf(ctx, exec)
        const model = await loadModel(root, options)
        return makeStatus(root, modelDir, model)
      })
    },
  }))

  ctx.effect(() => ctx.tools.register({
    name: 'ddd_init',
    description: '在当前仓库初始化 DDD 模型（.ddd/：project.yaml、contexts.yaml、decisions.yaml）。已初始化则报错不改动。先问用户项目名，再初始化；之后用 ddd_upsert 创建 context。',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: '项目名；省略用仓库目录名' },
        description: { type: 'string', description: '一句话项目/产品说明' },
        sourceRoots: { type: 'array', items: { type: 'string' }, description: '扫描源码用的目录（相对仓库根）；省略自动猜 src/app/lib 等' },
      },
      additionalProperties: false,
    },
    output: outputFor('初始化结果'),
    async execute(args, exec) {
      return guard(async () => {
        const root = await rootOf(ctx, exec)
        await initModel(root, { ...options, name: args.name, description: args.description, sourceRoots: args.sourceRoots })
        return {
          ok: true,
          initialized: true,
          modelDir,
          hint: '下一步：用 ddd_upsert kind=context 建第一个限界上下文；然后用 ddd_upsert 加 glossary / aggregate / invariant / stateMachine 等。',
        }
      })
    },
  }))

  ctx.effect(() => ctx.tools.register({
    name: 'ddd_query',
    description: '查询当前仓库的 DDD 模型。kind 省略且无 context：返回总览；kind 省略且有 context：返回该上下文的完整模型文档；指定 kind 时返回条目列表。可按 context / id / search 过滤；常用 kind：context, relationship, glossary, aggregate, entity, valueObject, domainEvent, command, service, policy, repository, factory, invariant, stateMachine, useCase, readModel, decision。',
    parameters: PARAMS.query,
    output: outputFor('DDD 查询结果'),
    async execute(args, exec) {
      return guard(async () => {
        const root = await rootOf(ctx, exec)
        const model = await loadModel(root, options)
        if (!model.initialized) return { ok: false, error: '模型尚未初始化。先调用 ddd_init。', hint: 'ddd_init' }
        return { ok: true, ...queryModel(model, args || {}) }
      })
    },
  }))

  ctx.effect(() => ctx.tools.register({
    name: 'ddd_upsert',
    description: '新增或更新 DDD 模型条目，可单条 kind+context+data，也可 items 批量。kind 可为 context / relationship / decision / glossary / aggregate / entity / valueObject / domainEvent / command / service / policy / repository / factory / invariant / stateMachine / useCase / readModel。除 context/relationship/decision 外都要 context。data 默认浅合并到已有条目（只传要改的字段）；replace:true 整条替换。证据用 evidence: [{path, symbol?, line?, note?}]。写入后自动校验并返回 applied / issues。',
    parameters: PARAMS.upsert,
    output: outputFor('写入结果'),
    async execute(args, exec) {
      return guard(async () => {
        const root = await rootOf(ctx, exec)
        return await upsertEntries(root, args || {}, options)
      })
    },
  }))

  ctx.effect(() => ctx.tools.register({
    name: 'ddd_delete',
    description: '删除 DDD 模型条目。除 context/relationship/decision 外需要 context + id。删除 context 若仍被 relationship 引用会拒绝；force:true 会同时删关系及 contexts/<id>.yaml。不会级联清理由它引用的条目，删除后运行 ddd_validate 修复悬空引用。',
    parameters: PARAMS.delete,
    output: outputFor('删除结果'),
    async execute(args, exec) {
      return guard(async () => {
        const root = await rootOf(ctx, exec)
        return await deleteEntry(root, args || {}, options)
      })
    },
  }))

  ctx.effect(() => ctx.tools.register({
    name: 'ddd_validate',
    description: '校验当前仓库的 DDD 模型：YAML 解析、id 重复、跨条目引用、状态机合法性、evidence 文件是否存在，并返回计数和完整度。只读；写入后跑一次。error 必须修复，warning 是需要审阅的建模提示。',
    parameters: PARAMS.validate,
    output: outputFor('校验结果'),
    async execute(args, exec) {
      return guard(async () => {
        const root = await rootOf(ctx, exec)
        const model = await loadModel(root, options)
        const validation = validateModel(model)
        const limit = Math.max(1, Math.min(200, Number(args.limit) || 50))
        return {
          ok: validation.ok,
          errorCount: validation.errorCount,
          warningCount: validation.warningCount,
          counts: validation.counts,
          metrics: validation.metrics,
          issues: validation.issues.slice(0, limit),
          issueTotal: validation.issues.length,
        }
      })
    },
  }))

  ctx.effect(() => ctx.tools.register({
    name: 'ddd_scan',
    description: '只读扫描当前仓库源码，作为 DDD 建模的证据来源。mode=symbols：用语言正则抽取 class/interface/type/enum/function/table 等候选，带 file:line，并按名称后缀给 DDD 候选 kind；mode=coupling：按 import/require 估算目录之间的耦合，供找限界上下文；mode=gaps：列出模型里缺 evidence / 缺不变量 / 缺状态机的条目。scope 限定目录，context 用其 codeRoots，query 过滤符号名。结果都是候选，需人工确认。',
    parameters: PARAMS.scan,
    output: outputFor('扫描结果'),
    async execute(args, exec) {
      return guard(async () => {
        const root = await rootOf(ctx, exec)
        const model = await loadModel(root, options)
        const mode = args.mode || 'symbols'
        if (mode === 'gaps') {
          const gaps = gapsFromModel(model)
          return { ok: true, ...gaps }
        }
        let roots = args.scope ? [String(args.scope)] : null
        if (args.context) {
          const c = model.contexts.find((x) => x.id === args.context)
          if (!c) return { ok: false, error: '找不到上下文：' + args.context }
          if (!roots) roots = Array.isArray(c.codeRoots) && c.codeRoots.length ? c.codeRoots : null
        }
        if (!roots) roots = model.initialized && Array.isArray(model.project.sourceRoots) && model.project.sourceRoots.length ? model.project.sourceRoots : ['.']
        const scanned = await scanSource(root, { roots, mode, query: args.query, limit: args.limit, model })
        return { ok: true, ...scanned }
      })
    },
  }))

  const skillService = ctx.get('skills')
  if (skillService && typeof skillService.register === 'function') {
    ctx.effect(() => skillService.register({
      name: 'ddd-model-from-code',
      description: COMPANION_SKILL_DESCRIPTION,
      whenToUse: COMPANION_SKILL_WHEN_TO_USE,
      content: companionSkillBody(),
      source: 'bundled',
      provider: 'ddd-modeler',
      path: COMPANION_SKILL_FILE,
      resourceBase: { kind: 'directory', path: path.dirname(COMPANION_SKILL_FILE) },
      invocation: { modelInvocable: true, userInvocable: true },
    }))
  }

  const systemPrompt = ctx.get('systemPrompt')
  if (systemPrompt && typeof systemPrompt.section === 'function' && config.enablePrompt !== false) {
    ctx.effect(() => systemPrompt.section({ name: 'ddd-modeler', order: 2310, text: PROMPT_SECTION, interpolate: false }))
  }

  const webServer = ctx.get('webServer')
  if (webServer && typeof webServer.register === 'function') {
    ctx.effect(() => webServer.register({
      kind: 'prefix',
      path: API_PREFIX,
      handler: async (request, response) => {
        const send = (status, body) => {
          const text = JSON.stringify(body)
          response.writeHead(status, {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
            'content-length': Buffer.byteLength(text),
          })
          response.end(text)
        }
        try {
          const url = new URL(request.url || '/', 'http://localhost')
          if (request.method !== 'GET' && request.method !== 'HEAD') return send(405, { ok: false, error: '只支持 GET' })
          const rel = url.pathname.slice(API_PREFIX.length).replace(/^\/+/, '')

          const listWorkspaces = () => {
            let base = []
            try {
              const registry = ctx.get('workspaceRegistry')
              if (registry && typeof registry.list === 'function') {
                base = registry.list().map((w) => ({ id: String(w.id), title: w.title, path: w.path }))
              }
            } catch { /* fall through */ }
            if (!base.length) {
              const cwd = process.cwd()
              base = [{ id: '__cwd__', title: path.basename(cwd) || 'cwd', path: cwd }]
            }
            const out = base.slice()
            const seen = new Set()
            for (const w of base) {
              let key = w.path
              try { key = realpathSync(w.path) } catch {}
              seen.add(key)
            }
            for (const w of base) {
              let wts = []
              try { wts = gitWorktrees(w.path) } catch {}
              for (const wt of wts) {
                if (!wt.path || wt.bare) continue
                let key = wt.path
                try { key = realpathSync(wt.path) } catch {}
                if (seen.has(key)) continue
                seen.add(key)
                out.push({
                  id: 'worktree:' + key,
                  title: (w.title || path.basename(w.path)) + ' · ' + (wt.branch || path.basename(wt.path)) + ' (worktree)',
                  path: wt.path,
                  worktree: true,
                  parentId: w.id,
                })
              }
            }
            return out
          }

          if (rel === 'health') return send(200, { ok: true })
          if (rel === 'workspaces') {
            const workspaces = listWorkspaces().map((w) => ({
              ...w,
              hasModel: existsSync(path.join(w.path, modelDir, 'project.yaml')),
            })).sort((a, b) => Number(b.hasModel) - Number(a.hasModel) || a.title.localeCompare(b.title))
            return send(200, { ok: true, workspaces })
          }
          if (rel === 'model') {
            const workspaceId = url.searchParams.get('workspaceId') || ''
            const w = listWorkspaces().find((x) => x.id === workspaceId)
            if (!w) return send(404, { ok: false, error: '未知 workspaceId：' + workspaceId })
            const model = await loadModel(w.path, options)
            const snap = snapshotOf(model)
            return send(200, { ok: true, workspace: w, ...snap })
          }
          if (rel === 'git-status') {
            const workspaceId = url.searchParams.get('workspaceId') || ''
            const w = listWorkspaces().find((x) => x.id === workspaceId)
            if (!w) return send(404, { ok: false, error: '未知 workspaceId：' + workspaceId })
            return send(200, gitOverview(w.path, modelDir))
          }
          if (rel === 'changes') {
            const workspaceId = url.searchParams.get('workspaceId') || ''
            const w = listWorkspaces().find((x) => x.id === workspaceId)
            if (!w) return send(404, { ok: false, error: '未知 workspaceId：' + workspaceId })
            const tag = url.searchParams.get('tag') || ''
            const includeWorktree = url.searchParams.get('includeWorktree') !== '0'
            try {
              const res = await gitModelDiff(w.path, { tag, includeWorktree, modelDir })
              return send(200, res)
            } catch (error) {
              return send(200, { ok: false, code: 'diff-failed', error: error instanceof Error ? error.message : String(error) })
            }
          }
          if (rel === 'evidence') {
            const workspaceId = url.searchParams.get('workspaceId') || ''
            const w = listWorkspaces().find((x) => x.id === workspaceId)
            if (!w) return send(404, { ok: false, error: '未知 workspaceId：' + workspaceId })
            const evPath = url.searchParams.get('path') || ''
            if (!evPath) return send(400, { ok: false, error: '缺少 path' })
            const abs = path.resolve(w.path, evPath)
            const inside = path.relative(w.path, abs)
            if (inside.startsWith('..') || path.isAbsolute(inside)) return send(400, { ok: false, error: '证据路径超出当前工作区' })
            if (!existsSync(abs)) return send(404, { ok: false, error: '证据文件不存在：' + evPath })
            try {
              const text = await readFile(abs, 'utf8')
              const lines = text.split(/\r?\n/)
              const requested = Number.parseInt(url.searchParams.get('line') || '1', 10)
              const focus = Number.isFinite(requested) && requested > 0 ? Math.min(requested, lines.length) : 1
              const from = Math.max(1, focus - 3)
              const to = Math.min(lines.length, focus + 6)
              const snippet = []
              for (let n = from; n <= to; n++) snippet.push({ line: n, text: lines[n - 1] })
              return send(200, { ok: true, path: evPath, line: focus, totalLines: lines.length, from, to, snippet })
            } catch {
              return send(400, { ok: false, error: '无法读取证据文件' })
            }
          }
          return send(404, { ok: false, error: '未知 API 路径：' + rel })
        } catch (error) {
          return send(500, { ok: false, error: error instanceof Error ? error.message : String(error) })
        }
      },
    }))
  }
}
