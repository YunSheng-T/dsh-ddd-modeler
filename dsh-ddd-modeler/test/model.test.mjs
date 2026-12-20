import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { initModel, upsertEntries, loadModel, validateModel, queryModel, deleteEntry, snapshotOf } from '../lib/model.js'
import { scanSource, gapsFromModel } from '../lib/scan.js'

async function tempProject() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'ddd-modeler-test-'))
  await initModel(root, { name: '订单平台', description: 'test project', sourceRoots: ['src'] })
  return root
}

async function seedOrdering(root) {
  const result = await upsertEntries(root, { items: [
    { kind: 'context', id: 'ordering', data: { name: '订单', subdomain: 'core', description: '下单流程' } },
    { kind: 'context', id: 'inventory', data: { name: '库存', subdomain: 'supporting' } },
    { kind: 'relationship', id: 'ordering-inventory', data: { from: 'ordering', to: 'inventory', pattern: 'customer-supplier' } },
    { kind: 'glossary', context: 'ordering', id: 'order', data: { term: '订单', definition: '客户确认购买后形成的承诺', aliases: ['Order'] } },
    { kind: 'aggregate', context: 'ordering', id: 'order', data: { name: '订单', root: 'order-entity', invariants: ['order-total'], stateMachine: 'order-lifecycle', commands: ['place-order'], events: ['order-placed'] } },
    { kind: 'entity', context: 'ordering', id: 'order-entity', data: { name: 'Order', aggregate: 'order', isRoot: true, identity: ['orderNo'] } },
    { kind: 'invariant', context: 'ordering', id: 'order-total', data: { statement: '订单总额等于订单行金额之和', severity: 'must', scope: 'order' } },
    { kind: 'stateMachine', context: 'ordering', id: 'order-lifecycle', data: { name: '订单生命周期', aggregate: 'order', initialState: 'pending', terminalStates: ['cancelled'], states: [{ id: 'pending', name: '待支付' }, { id: 'paid', name: '已支付' }, { id: 'cancelled', name: '已取消' }], transitions: [{ from: 'pending', to: 'paid', on: 'pay-order' }, { from: 'pending', to: 'cancelled', on: 'cancel-order' }] } },
    { kind: 'domainEvent', context: 'ordering', id: 'order-placed', data: { name: 'OrderPlaced', aggregate: 'order' } },
    { kind: 'command', context: 'ordering', id: 'place-order', data: { name: 'PlaceOrder', aggregate: 'order' } },
  ] })
  assert.equal(result.ok, true, JSON.stringify(result.issues))
  return result
}

test('init, load, validate empty model and refuse double-init', async () => {
  const root = await tempProject()
  try {
    const model = await loadModel(root)
    assert.equal(model.initialized, true)
    assert.equal(model.project.name, '订单平台')
    assert.deepEqual(model.project.sourceRoots, ['src'])
    const v = validateModel(model)
    assert.equal(v.ok, true)
    assert.equal(v.errorCount, 0)
    await assert.rejects(initModel(root, {}), /已经有/)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('full DDD model can be written, queried and validated', async () => {
  const root = await tempProject()
  try {
    await seedOrdering(root)
    const model = await loadModel(root)
    const v = validateModel(model)
    assert.equal(v.errorCount, 0, JSON.stringify(v.issues))
    assert.equal(v.counts.contexts, 2)
    assert.equal(v.counts.aggregate, 1)
    assert.equal(v.counts.stateMachine, 1)

    const overview = queryModel(model)
    assert.equal(overview.counts.contexts, 2)
    const glossary = queryModel(model, { kind: 'glossary', context: 'ordering' })
    assert.equal(glossary.total, 1)
    assert.equal(glossary.items[0].term, '订单')
    const doc = queryModel(model, { context: 'ordering' })
    assert.equal(doc.ok, true)
    assert.equal(doc.doc.aggregates[0].id, 'order')

  } finally { await rm(root, { recursive: true, force: true }) }
})

test('upsert merges shallowly, supports replace, auto ids and id lookup', async () => {
  const root = await tempProject()
  try {
    await upsertEntries(root, { kind: 'context', data: { name: 'Billing', subdomain: 'supporting' } })
    const model = await loadModel(root)
    const context = model.contexts.find((c) => c.name === 'Billing')
    assert.ok(context)
    const id = context.id
    await upsertEntries(root, { kind: 'glossary', context: id, id: 'invoice', data: { term: '账单', definition: 'a', status: 'proposed' } })
    await upsertEntries(root, { kind: 'glossary', context: id, id: 'invoice', data: { definition: 'b' } })
    let doc = (await loadModel(root)).docs[id]
    assert.equal(doc.glossary[0].term, '账单')
    assert.equal(doc.glossary[0].definition, 'b')
    await upsertEntries(root, { kind: 'glossary', context: id, id: 'invoice', replace: true, data: { term: '账单', definition: 'c' } })
    doc = (await loadModel(root)).docs[id]
    assert.equal(doc.glossary[0].status, undefined)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('validator catches dangling refs and bad state machines', async () => {
  const root = await tempProject()
  try {
    await upsertEntries(root, { items: [
      { kind: 'context', id: 'c', data: { name: 'C', subdomain: 'core' } },
      { kind: 'aggregate', context: 'c', id: 'a', data: { name: 'A', invariants: ['nope'], stateMachine: 'missing' } },
      { kind: 'stateMachine', context: 'c', id: 'sm', data: { aggregate: 'missing', initialState: 'x', states: [{ id: 'y' }], transitions: [{ from: 'y', to: 'z' }] } },
      { kind: 'domainEvent', context: 'c', id: 'e', data: { name: 'E', aggregate: 'missing' } },
    ] })
    const v = validateModel(await loadModel(root))
    assert.equal(v.ok, false)
    assert.ok(v.issues.some((i) => i.code === 'aggregate-invariant-ref'))
    assert.ok(v.issues.some((i) => i.code === 'aggregate-sm-ref'))
    assert.ok(v.issues.some((i) => i.code === 'statemachine-initial-missing'))
    assert.ok(v.issues.some((i) => i.code === 'statemachine-transition-to'))
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('delete removes item and force-removes relationships when deleting a context', async () => {
  const root = await tempProject()
  try {
    await seedOrdering(root)
    await deleteEntry(root, { kind: 'glossary', context: 'ordering', id: 'order' })
    let model = await loadModel(root)
    assert.equal((model.docs.ordering.glossary || []).length, 0)
    await assert.rejects(deleteEntry(root, { kind: 'context', id: 'inventory' }), /force/)
    await deleteEntry(root, { kind: 'context', id: 'inventory', force: true })
    model = await loadModel(root)
    assert.equal(model.contexts.length, 1)
    assert.equal(model.relationships.length, 0)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('scan extracts candidates, coupling and gaps', async () => {
  const root = await tempProject()
  try {
    await mkdir(path.join(root, 'src', 'orders'), { recursive: true })
    await mkdir(path.join(root, 'src', 'inventory'), { recursive: true })
    await writeFile(path.join(root, 'src', 'orders', 'order.ts'), [
      "import { Stock } from '../inventory/stock'",
      'export class OrderRepository {}',
      'export interface Order { id: string }',
      'export enum OrderStatus { New, Paid }',
      'export class OrderService { ',
      '  async place(OrderRepository): Promise<void> {}',
      '}',
    ].join('\n'))
    await writeFile(path.join(root, 'src', 'inventory', 'stock.ts'), 'export class Stock {}\nexport class StockService {}\n')
    await writeFile(path.join(root, 'src', 'orders', 'model.java'), 'public class OrderAggregate {}\ninterface PayCommand {}\n')
    const out = await scanSource(root, { roots: ['src'], mode: 'symbols', limit: 100 })
    assert.ok(out.items.some((x) => x.name === 'OrderRepository' && x.candidate === 'repository'))
    assert.ok(out.items.some((x) => x.name === 'OrderStatus' && x.candidate === 'stateMachine'))
    assert.ok(out.items.some((x) => x.name === 'OrderAggregate'))
    assert.ok(out.items.some((x) => x.name === 'PayCommand' && x.candidate === 'command'))
    const coupling = await scanSource(root, { roots: ['src'], mode: 'coupling' })
    assert.ok(coupling.items.some((x) => x.edge.includes('orders') && x.edge.includes('inventory')))
    await seedOrdering(root)
    const gaps = gapsFromModel(await loadModel(root))
    assert.equal(gaps.initialized, true)
  } finally { await rm(root, { recursive: true, force: true }) }
})

test('snapshot is JSON-safe and evidence path validation warns for missing files', async () => {
  const root = await tempProject()
  try {
    await upsertEntries(root, { items: [
      { kind: 'context', id: 'c', data: { name: 'C', subdomain: 'core' } },
      { kind: 'glossary', context: 'c', id: 't', data: { term: '术语', definition: '定义', evidence: [{ path: 'src/missing.ts', line: 1 }] } },
    ] })
    const model = await loadModel(root)
    const v = validateModel(model)
    assert.equal(v.ok, true)
    assert.ok(v.issues.some((i) => i.code === 'evidence-missing'))
    const snap = snapshotOf(model)
    assert.doesNotThrow(() => JSON.stringify(snap))
    assert.equal(snap.counts.contexts, 1)
  } finally { await rm(root, { recursive: true, force: true }) }
})
