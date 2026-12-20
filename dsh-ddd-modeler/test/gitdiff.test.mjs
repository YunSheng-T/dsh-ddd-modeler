import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

import { initModel, upsertEntries } from '../lib/model.js'
import { gitOverview, gitModelDiff } from '../lib/gitdiff.js'

function git(root, ...args) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
}

async function makeRepo() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'ddd-gitdiff-test-'))
  await initModel(root, { name: '订单平台', description: 'git diff test', sourceRoots: ['src'] })
  const res = await upsertEntries(root, { items: [
    { kind: 'context', id: 'ordering', data: { name: '订单', subdomain: 'core', description: '下单流程' } },
    { kind: 'aggregate', context: 'ordering', id: 'order', data: { name: '订单', root: 'order-entity', invariants: ['order-total'], commands: ['place-order'], events: ['order-placed'] } },
    { kind: 'entity', context: 'ordering', id: 'order-entity', data: { name: 'Order', aggregate: 'order', isRoot: true, identity: ['orderNo'] } },
    { kind: 'invariant', context: 'ordering', id: 'order-total', data: { statement: '订单总额等于订单行金额之和', severity: 'must', scope: 'order' } },
    { kind: 'domainEvent', context: 'ordering', id: 'order-placed', data: { name: 'OrderPlaced', aggregate: 'order' } },
    { kind: 'command', context: 'ordering', id: 'place-order', data: { name: 'PlaceOrder', aggregate: 'order' } },
  ] })
  assert.equal(res.ok, true, JSON.stringify(res.issues))
  git(root, 'init', '-q', '-b', 'main')
  git(root, 'config', 'user.email', 'ddd-test@local')
  git(root, 'config', 'user.name', 'ddd-test')
  git(root, 'add', '.ddd')
  git(root, 'commit', '-qm', 'v1 baseline')
  git(root, 'tag', 'v1.0.0')
  return root
}

test('git tag diff finds semantic changes, impacts and checks', async () => {
  const root = await makeRepo()
  try {
    const ov = gitOverview(root, '.ddd')
    assert.equal(ov.isGit, true)
    assert.equal(ov.branch, 'main')
    assert.equal(ov.defaultTag, 'v1.0.0')

    await upsertEntries(root, { kind: 'aggregate', context: 'ordering', id: 'order', data: { description: '订单聚合（v2 调整）' } })
    const res = await gitModelDiff(root, { tag: 'v1.0.0', includeWorktree: true })
    assert.equal(res.ok, true, res.error)
    assert.equal(res.summary.total, 1)
    assert.equal(res.summary.modified, 1)
    assert.equal(res.changes[0].kind, 'aggregate')
    assert.equal(res.changes[0].action, 'modified')
    assert.ok(res.changes[0].fields.includes('description'))
    assert.ok(res.impacts.some((x) => x.kind === 'invariant' && x.id === 'order-total'))
    assert.ok(res.checks.some((x) => x.text.includes('校验通过')))

    const onlyCommitted = await gitModelDiff(root, { tag: 'v1.0.0', includeWorktree: false })
    assert.equal(onlyCommitted.ok, true, onlyCommitted.error)
    assert.equal(onlyCommitted.summary.total, 0)

    git(root, 'add', '.ddd')
    git(root, 'commit', '-qm', 'v2 change')
    const committed = await gitModelDiff(root, { tag: 'v1.0.0', includeWorktree: false })
    assert.equal(committed.ok, true, committed.error)
    assert.equal(committed.summary.modified, 1)
    assert.equal(committed.commits.length, 1)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('git diff returns clear errors for non-git and bad tags', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'ddd-gitdiff-nongit-'))
  try {
    const ov = gitOverview(root, '.ddd')
    assert.equal(ov.isGit, false)
    const bad = await gitModelDiff(root, { tag: 'v1.0.0' })
    assert.equal(bad.code, 'not-git')
  } finally { await rm(root, { recursive: true, force: true }) }
})
