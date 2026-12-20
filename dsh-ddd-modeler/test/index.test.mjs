import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile, mkdir } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { apply } from '../index.js'

function makeCtx(root, registry) {
  const tools = new Map()
  const sections = []
  const skills = []
  let apiHandler = null
  const services = {
    workingDirectory: { ensure: async () => root },
    systemPrompt: { section: (s) => { sections.push(s); return () => {} } },
    skills: { register: (skill) => { skills.push(skill); return () => {} } },
    workspaceRegistry: { list: () => registry },
    webServer: { register: (r) => { apiHandler = r.handler; return () => {} } },
  }
  const ctx = {
    get(name) { return services[name] },
    effect(fn) { return fn() },
    tools: { register(def) { tools.set(def.name, def); return () => {} } },
  }
  return { ctx, tools, sections, skills, getApi: () => apiHandler }
}

function callApi(handler, url) {
  const response = { status: 0, body: null, writeHead(s) { this.status = s }, end(text) { try { this.body = JSON.parse(String(text)) } catch { this.body = text } } }
  return Promise.resolve(handler({ method: 'GET', url }, response)).then(() => response)
}

test('host apply registers the seven ddd tools, prompt section, companion skill and API', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'ddd-index-test-'))
  try {
    const { ctx, tools, sections, skills, getApi } = makeCtx(root, [{ id: 'w1', title: 'Demo', path: root }])
    apply(ctx, { modelDir: '.ddd', enablePrompt: true })
    assert.deepEqual([...tools.keys()].sort(), ['ddd_delete', 'ddd_init', 'ddd_query', 'ddd_scan', 'ddd_status', 'ddd_upsert', 'ddd_validate'])
    assert.equal(sections.length, 1)
    assert.match(sections[0].text, /ddd_status/)
    assert.equal(skills.length, 1)
    assert.equal(skills[0].name, 'ddd-model-from-code')
    assert.equal(skills[0].provider, 'ddd-modeler')
    assert.match(skills[0].description, /existing code repository/)
    assert.match(skills[0].content, /ddd_status/)
    assert.ok(skills[0].path.endsWith('/skills/ddd-model-from-code/SKILL.md'))
    assert.equal(skills[0].resourceBase.kind, 'directory')

    let r = await tools.get('ddd_status').execute({}, { agent: {} })
    assert.equal(r.initialized, false)
    r = await tools.get('ddd_init').execute({ name: '索引测试', description: 'test' }, { agent: {} })
    assert.equal(r.ok, true)

    await mkdir(path.join(root, 'src'), { recursive: true })
    await writeFile(path.join(root, 'src', 'a.ts'), 'export class OrderRepository {}\n')
    r = await tools.get('ddd_scan').execute({ mode: 'symbols', limit: 10 }, { agent: {} })
    assert.equal(r.ok, true)
    assert.ok(r.items.some((x) => x.name === 'OrderRepository'))

    r = await tools.get('ddd_upsert').execute({ items: [
      { kind: 'context', id: 'ordering', data: { name: '订单', subdomain: 'core' } },
      { kind: 'glossary', context: 'ordering', id: 'order', data: { term: '订单', definition: '承诺' } },
    ] }, { agent: {} })
    assert.equal(r.ok, true)
    r = await tools.get('ddd_query').execute({ kind: 'glossary' }, { agent: {} })
    assert.equal(r.total, 1)
    r = await tools.get('ddd_validate').execute({}, { agent: {} })
    assert.equal(r.errorCount, 0)

    const handler = getApi()
    const ws = await callApi(handler, '/ddd-modeler/api/workspaces')
    assert.equal(ws.status, 200)
    assert.equal(ws.body.workspaces[0].hasModel, true)
    const model = await callApi(handler, '/ddd-modeler/api/model?workspaceId=w1')
    assert.equal(model.status, 200)
    assert.equal(model.body.initialized, true)
    assert.equal(model.body.counts.contexts, 1)
    assert.equal(model.body.contexts[0].id, 'ordering')
    assert.equal(model.body.contexts[0].counts.glossary, 1)
    assert.ok(model.body.docs.ordering.glossary.length === 1)
  } finally { await rm(root, { recursive: true, force: true }) }
})
