// Seed the DataOps example model into the session workspace's .ddd directory.
// Usage: node scripts/seed-dataops-demo.mjs [repo-root]
import { rm } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { initModel, upsertEntries, loadModel, validateModel } from '../lib/model.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(process.argv[2] || path.join(here, '..', '..'))
const g = (id, term, definition, extra = {}) => ({ id, term, definition, status: 'accepted', ...extra })
const i = (id, statement, scope, extra = {}) => ({ id, statement, scope, severity: 'must', status: 'accepted', ...extra })
const c = (id, context, name, extra = {}) => ({ kind: 'command', context, id, data: { name, ...extra } })
const e = (id, context, name, extra = {}) => ({ kind: 'domainEvent', context, id, data: { name, ...extra } })

await rm(path.join(root, '.ddd'), { recursive: true, force: true })
await initModel(root, {
  name: 'DataOps 数据研发平台',
  description: 'DataOps 从数据需求到数据 CI/CD 的领域模型示例：交付流程、数据建模、开发验证、数据 CI/CD 与运行质量。',
  sourceRoots: ['dsh-ddd-modeler'],
})

const items = [
  // ───────────────────────────── contexts ─────────────────────────────
  { kind: 'context', id: 'delivery-flow', data: { name: '数据交付流程', subdomain: 'core', status: 'active', owner: 'data-platform', description: 'DataOps 工作项从需求到数据 CICD 的阶段、门禁与签收，是端到端交付的主线。', tags: ['dataops', 'workflow'] } },
  { kind: 'context', id: 'modeling', data: { name: '数据建模与设计', subdomain: 'core', status: 'active', owner: 'data-architecture', description: '把已签收的数据需求落成可开发的数据设计：target、grain、主键、分区、生命周期与证据。', tags: ['dataops', 'design'] } },
  { kind: 'context', id: 'development', data: { name: '开发验证', subdomain: 'supporting', status: 'active', owner: 'data-engineering', description: '开发多产物（sql / etl / schedule / api / ops / tests）并记录 build、scan、deploy、test 的验证尝试与合入门禁。', tags: ['dataops', 'stage-4'] } },
  { kind: 'context', id: 'data-cicd', data: { name: '数据 CI/CD', subdomain: 'core', status: 'active', owner: 'release-engineering', description: 'Stage 5：对已合入的 Stage 4 交付物执行一次 build / scan / test / package，产出可追溯的制品包、manifest 与 checksums；外部环境状态只读，不是门禁。', tags: ['dataops', 'stage-5', 'cicd'] } },
  { kind: 'context', id: 'runtime-quality', data: { name: '调度运行与数据质量', subdomain: 'supporting', status: 'active', owner: 'data-platform', description: '运行态：调度触发数据运行实例、质量规则与数据事故；失败事件回流成新的工作项。', tags: ['dataops', 'runtime'] } },

  // ───────────────────────────── relationships ─────────────────────────────
  { kind: 'relationship', id: 'rel-flow-modeling', data: { from: 'delivery-flow', to: 'modeling', pattern: 'customer-supplier', description: 'delivery-flow 需求签收后，把需求与验收交给 modeling；modeling 返回 design 签收作为阶段产物。' } },
  { kind: 'relationship', id: 'rel-modeling-development', data: { from: 'modeling', to: 'development', pattern: 'customer-supplier', description: 'design / tech-plan 是开发验证的输入；开发只按已签收的设计实现。' } },
  { kind: 'relationship', id: 'rel-development-cicd', data: { from: 'development', to: 'data-cicd', pattern: 'customer-supplier', description: '只有已合入的 develop 交付物与 commit 才能进入数据 CICD；CICD 不消费未合入产物。' } },
  { kind: 'relationship', id: 'rel-flow-cicd', data: { from: 'delivery-flow', to: 'data-cicd', pattern: 'partnership', description: '共同约定 develop.merge gate 与 Stage 5 的完成边界；data-cicd 把 pipeline 结果写回工作项。' } },
  { kind: 'relationship', id: 'rel-cicd-runtime', data: { from: 'data-cicd', to: 'runtime-quality', pattern: 'published-language', description: 'data-cicd 以标准 release manifest / artifact digest 作为发布语言，runtime-quality 读取运行态结果。' } },
  { kind: 'relationship', id: 'rel-runtime-flow', data: { from: 'runtime-quality', to: 'delivery-flow', pattern: 'customer-supplier', description: '数据事故与质量告警回流为新工作项或修复需求，重新进入交付流程。' } },

  // ═════════════════════════════ delivery-flow ═════════════════════════════
  { kind: 'glossary', context: 'delivery-flow', ...g('term-workitem', '工作项', '跨多轮、会产生交付物的任务容器：workitems/<YYYY-MM-DD>-<slug>/，保存状态、阶段和交付物索引。', { aliases: ['WorkItem'] }) },
  { kind: 'glossary', context: 'delivery-flow', ...g('term-stage', '阶段', 'DataOps 工作项所处的交付阶段：requirement、design、analysis、solution、tech-plan、develop、data-cicd；Stage 6 不在本版范围。', { aliases: ['Stage'] }) },
  { kind: 'glossary', context: 'delivery-flow', ...g('term-gate', '门禁', '阶段推进前必须通过的检查点；有 gate、role、status 与签收记录。', { aliases: ['Gate'] }) },
  { kind: 'glossary', context: 'delivery-flow', ...g('term-signoff', '签收', '对某个 gate 的显式通过记录；只认用户轮次里的【签收】内容，不可自签。', { aliases: ['Sign-off'] }) },
  { kind: 'glossary', context: 'delivery-flow', ...g('term-blocking-gap', '阻断缺口', 'severity=blocking 且未关闭的缺口；存在时不得推进到下一阶段。', { aliases: ['blocking gap'] }) },
  { kind: 'glossary', context: 'delivery-flow', ...g('term-deliverable', '阶段交付物', '落在 deliverables/<stage>/ 的 YAML 交付物与证据，例如 requirement.yaml、design.yaml、develop.yaml、cicd.yaml。', { aliases: ['Deliverable'] }) },

  { kind: 'aggregate', context: 'delivery-flow', id: 'workitem', data: { name: '工作项', description: '工作项聚合：阶段、门禁、缺口和交付物索引的一致性边界。', root: 'workitem-entity', invariants: ['flow-gate-required', 'flow-stage-order', 'flow-cicd-requires-merge', 'flow-blocking-gap-stops', 'flow-no-self-signoff'], stateMachine: 'workitem-lifecycle', commands: ['create-workitem', 'advance-stage', 'record-signoff', 'open-gap', 'close-gap'], events: ['workitem-created', 'gate-signed', 'stage-advanced', 'gap-opened', 'gap-closed'], services: ['stage-gate-service'], repository: 'workitem-repository' } },
  { kind: 'aggregate', context: 'delivery-flow', id: 'deliverable-ledger', data: { name: '交付物台账', description: '按工作项记录阶段交付物与 ArtifactRevision；审计与阶段卡都引用这里。', root: 'deliverable-ledger-entity', invariants: ['ledger-revision-immutable'], commands: ['record-deliverable'], events: ['deliverable-recorded'], services: ['deliverable-ledger-service'], repository: 'deliverable-ledger-repository' } },

  { kind: 'entity', context: 'delivery-flow', id: 'workitem-entity', data: { name: 'WorkItem', aggregate: 'workitem', isRoot: true, identity: ['workitemId'], attributes: [{ name: 'workitemId', type: 'string', required: true }, { name: 'title', type: 'string', required: true }, { name: 'stage', type: 'Stage' }, { name: 'owner', type: 'string' }, { name: 'requester', type: 'string' }, { name: 'priority', type: 'string' }, { name: 'status', type: 'string' }, { name: 'currentIteration', type: 'integer' }], description: '一个跨轮次的数据需求/变更任务。' } },
  { kind: 'entity', context: 'delivery-flow', id: 'gate-record-entity', data: { name: 'GateRecord', aggregate: 'workitem', identity: ['gate'], attributes: [{ name: 'gate', type: 'string', required: true, description: 'requirement / design / develop.code_review / develop.merge' }, { name: 'role', type: 'string', description: 'BA / SE / Committer / 需求方' }, { name: 'status', type: 'string', description: 'pending / approved / rejected' }, { name: 'signer', type: 'string' }, { name: 'signedAt', type: 'string' }, { name: 'evidence', type: 'string' }], description: '一个 gate 的签收记录。' } },
  { kind: 'entity', context: 'delivery-flow', id: 'gap-entity', data: { name: 'Gap', aggregate: 'workitem', identity: ['gapId'], attributes: [{ name: 'gapId', type: 'string', required: true }, { name: 'severity', type: 'string', description: 'blocking / non-blocking / execution-blocking' }, { name: 'status', type: 'string', description: 'open / closed' }, { name: 'stage', type: 'string' }, { name: 'description', type: 'string' }], description: '未满足的需求、证据或执行缺口。' } },
  { kind: 'entity', context: 'delivery-flow', id: 'deliverable-ledger-entity', data: { name: 'DeliverableLedger', aggregate: 'deliverable-ledger', isRoot: true, identity: ['workitemId'], attributes: [{ name: 'workitemId', type: 'string', required: true }, { name: 'revisions', type: 'DeliverableRevision[]' }] } },
  { kind: 'entity', context: 'delivery-flow', id: 'deliverable-revision-entity', data: { name: 'DeliverableRevision', aggregate: 'deliverable-ledger', identity: ['revisionId'], attributes: [{ name: 'revisionId', type: 'string', required: true }, { name: 'kind', type: 'string' }, { name: 'path', type: 'string' }, { name: 'revision', type: 'integer' }, { name: 'createdAt', type: 'string' }] } },
  { kind: 'valueObject', context: 'delivery-flow', id: 'stage-state-vo', data: { name: 'StageState', aggregate: 'workitem', attributes: [{ name: 'stage', type: 'string', required: true }, { name: 'substage', type: 'string' }, { name: 'status', type: 'string' }] } },
  { kind: 'valueObject', context: 'delivery-flow', id: 'signoff-vo', data: { name: 'Signoff', aggregate: 'workitem', attributes: [{ name: 'gate', type: 'string', required: true }, { name: 'role', type: 'string' }, { name: 'status', type: 'string' }, { name: 'signer', type: 'string' }, { name: 'signedAt', type: 'string' }] } },

  { kind: 'invariant', context: 'delivery-flow', ...i('flow-gate-required', '阶段推进前，目标 gate 必须有 approved 的签收记录；缺 gate 不得前进。', 'workitem') },
  { kind: 'invariant', context: 'delivery-flow', ...i('flow-stage-order', '阶段只能按 requirement → design → analysis → solution → tech-plan → develop → data-cicd → done 推进；唯一例外是 data-cicd 的 blocking scan 回流到 develop。', 'workitem') },
  { kind: 'invariant', context: 'delivery-flow', ...i('flow-cicd-requires-merge', '进入数据 CICD 前，gate=develop.merge 必须已经 merged，且 commit 已记录。', 'workitem') },
  { kind: 'invariant', context: 'delivery-flow', ...i('flow-blocking-gap-stops', '存在未关闭的 blocking gap 时，不得推进到下一阶段。', 'workitem') },
  { kind: 'invariant', context: 'delivery-flow', ...i('flow-no-self-signoff', '签收人不能是当前交付物提交人；签收只认用户轮次中的明确记录。', 'workitem') },
  { kind: 'invariant', context: 'delivery-flow', ...i('ledger-revision-immutable', '已记录的 ArtifactRevision 内容不可变；修改必须产生新的 revision。', 'deliverable-ledger') },

  { kind: 'stateMachine', context: 'delivery-flow', id: 'workitem-lifecycle', data: { name: '工作项生命周期', aggregate: 'workitem', initialState: 'intake', terminalStates: ['done'], states: [{ id: 'intake', name: '受理' }, { id: 'requirement', name: '需求' }, { id: 'design', name: '设计' }, { id: 'analysis', name: '分析' }, { id: 'solution', name: '需求方案' }, { id: 'tech-plan', name: '技术方案' }, { id: 'develop', name: '开发验证' }, { id: 'data-cicd', name: '数据 CICD' }, { id: 'done', name: '已完成' }], transitions: [{ from: 'intake', to: 'requirement', on: 'start-requirement', guard: '已建工作项' }, { from: 'requirement', to: 'design', on: 'signoff-requirement', guard: 'gate=requirement approved' }, { from: 'design', to: 'analysis', on: 'signoff-design', guard: 'gate=design approved' }, { from: 'analysis', to: 'solution', on: 'approve-analysis', guard: '3a 分析通过' }, { from: 'solution', to: 'tech-plan', on: 'approve-solution', guard: '3b 需求方案通过' }, { from: 'tech-plan', to: 'develop', on: 'start-develop', guard: '3c 技术方案已签收' }, { from: 'develop', to: 'data-cicd', on: 'trigger-pipeline', guard: 'gate=develop.merge merged 且 commit 已记录' }, { from: 'data-cicd', to: 'done', on: 'complete-stage-5', guard: 'pipeline 成功且制品包生成' }, { from: 'data-cicd', to: 'develop', on: 'return-to-development', guard: 'scan 有 blocking，回流修复' }] } },

  c('create-workitem', 'delivery-flow', 'CreateWorkItem', { description: '创建或恢复一个工作项。' }),
  c('advance-stage', 'delivery-flow', 'AdvanceStage', { description: '在 gate 和 gap 都满足时推进阶段。' }),
  c('record-signoff', 'delivery-flow', 'RecordSignoff', { description: '记录某个 gate 的签收。' }),
  c('open-gap', 'delivery-flow', 'OpenGap', { description: '记录一个缺口。' }),
  c('close-gap', 'delivery-flow', 'CloseGap', { description: '关闭缺口并附证据。' }),
  c('record-deliverable', 'delivery-flow', 'RecordDeliverable', { description: '记录一个阶段交付物修订。' }),
  e('workitem-created', 'delivery-flow', 'WorkitemCreated'),
  e('gate-signed', 'delivery-flow', 'GateSigned'),
  e('stage-advanced', 'delivery-flow', 'StageAdvanced'),
  e('gap-opened', 'delivery-flow', 'GapOpened'),
  e('gap-closed', 'delivery-flow', 'GapClosed'),
  e('deliverable-recorded', 'delivery-flow', 'DeliverableRecorded'),
  { kind: 'service', context: 'delivery-flow', id: 'stage-gate-service', data: { name: '阶段门禁服务', description: '计算当前工作项的 gate 状态与下一阶段是否可推进。', operations: ['checkGate', 'nextStage'] } },
  { kind: 'service', context: 'delivery-flow', id: 'deliverable-ledger-service', data: { name: '交付物台账服务', description: '记录、查询阶段交付物的 ArtifactRevision。', operations: ['recordRevision', 'latestRevision'] } },
  { kind: 'repository', context: 'delivery-flow', id: 'workitem-repository', data: { name: 'WorkItemRepository', aggregate: 'workitem', description: '按 workitemId / 阶段读取和保存工作项。', methods: ['findById', 'save'] } },
  { kind: 'repository', context: 'delivery-flow', id: 'deliverable-ledger-repository', data: { name: 'DeliverableLedgerRepository', aggregate: 'deliverable-ledger', methods: ['findByWorkitem', 'append'] } },
  { kind: 'policy', context: 'delivery-flow', id: 'signoff-advances-flow', data: { name: '签收后推进阶段', when: 'gate-signed', then: 'advance-stage', condition: 'gate 为当前阶段 gate 且无 blocking gap', description: '签收记录产生后，满足条件即可推进到下一阶段。' } },
  { kind: 'useCase', context: 'delivery-flow', id: 'advance-workitem', data: { name: '推进交付工作项', actor: 'DataOps Agent', description: '从当前阶段走到下一阶段并留下签收证据。', steps: ['读取 workitem 与当前 stage', '核对 gate 与 blocking gap', '生成/签收阶段交付物', '调用 advance-stage'], involves: ['workitem', 'stage-gate-service'] } },
  { kind: 'useCase', context: 'delivery-flow', id: 'handle-blocking-gap', data: { name: '处理阻断缺口', actor: 'DataOps Agent', description: '识别 blocking gap，要求补齐后再推进。', steps: ['列出 open gap', '标 blocking', '向用户要证据或修复', '关闭后重跑门禁'], involves: ['gap-entity', 'flow-blocking-gap-stops'] } },
  { kind: 'decision', id: 'adr-stage-6-out-of-scope', data: { title: '本版不实现 Stage 6', context: 'delivery-flow', decision: 'Stage 6（复盘）不在本版范围，不展示复盘页面。', status: 'accepted', date: '2026-12-19' } },

  // ═════════════════════════════ modeling ═════════════════════════════
  { kind: 'glossary', context: 'modeling', ...g('term-data-design', '数据设计', 'deliverables/design/design.yaml 的结构化内容：target table / grain / primaryKey / partition / lifecycle、sources、fields、join、filter、steps、metrics、schedule、quality、impact、gaps。', { aliases: ['DataDesign'] }) },
  { kind: 'glossary', context: 'modeling', ...g('term-grain', '粒度', '一行数据代表的一次业务事实；说不清 grain 就不能进入开发。', { aliases: ['Grain'] }) },
  { kind: 'glossary', context: 'modeling', ...g('term-data-map', '数据地图', '场景 → 主题 → 业务对象 → 逻辑实体 → 物理资产的寻源链路。', { aliases: ['DataMap'] }) },
  { kind: 'glossary', context: 'modeling', ...g('term-lineage', '血缘', '字段/表级的上下游依赖关系；与 DataMap 分开标注。', { aliases: ['Lineage'] }) },
  { kind: 'glossary', context: 'modeling', ...g('term-metric', '指标口径', '可复用的指标定义：名称、表达式、粒度、owner 与版本。', { aliases: ['Metric'] }) },
  { kind: 'glossary', context: 'modeling', ...g('term-design-evidence', '设计证据', '支持设计决策的 dataMap、lineage、profile 事实；必须区分来源。', { aliases: ['DesignEvidence'] }) },

  { kind: 'aggregate', context: 'modeling', id: 'data-design', data: { name: '数据设计', description: '把已签收的需求定义成可开发、可评审的数据设计。', root: 'data-design-entity', invariants: ['design-grain-required', 'design-requirement-approved', 'design-evidence-separate', 'design-target-required'], stateMachine: 'design-lifecycle', commands: ['prepare-design', 'signoff-design', 'supersede-design'], events: ['design-prepared', 'design-approved', 'design-superseded'], services: ['design-validator'], repository: 'design-repository' } },
  { kind: 'aggregate', context: 'modeling', id: 'metric-definition', data: { name: '指标口径', description: '指标的定义与 owner；一个指标只有一个口径。', root: 'metric-entity', invariants: ['metric-single-owner'], commands: ['define-metric'], events: ['metric-defined'], repository: 'metric-repository' } },

  { kind: 'entity', context: 'modeling', id: 'data-design-entity', data: { name: 'DataDesign', aggregate: 'data-design', isRoot: true, identity: ['designId'], attributes: [{ name: 'workitemId', type: 'string', required: true }, { name: 'targetTable', type: 'TableRef', required: true }, { name: 'grain', type: 'Grain', required: true }, { name: 'primaryKey', type: 'string[]' }, { name: 'partition', type: 'PartitionSpec' }, { name: 'lifecycle', type: 'string' }, { name: 'sources', type: 'string[]' }, { name: 'fields', type: 'string[]' }, { name: 'join', type: 'string' }, { name: 'filter', type: 'string' }, { name: 'steps', type: 'string[]' }, { name: 'metrics', type: 'string[]' }, { name: 'schedule', type: 'string' }, { name: 'dataMapPath', type: 'string' }, { name: 'gaps', type: 'string[]' }] } },
  { kind: 'entity', context: 'modeling', id: 'metric-entity', data: { name: 'MetricDefinition', aggregate: 'metric-definition', isRoot: true, identity: ['metricId'], attributes: [{ name: 'metricId', type: 'string', required: true }, { name: 'name', type: 'string', required: true }, { name: 'expression', type: 'string', required: true }, { name: 'grain', type: 'Grain' }, { name: 'owner', type: 'string', required: true }, { name: 'unit', type: 'string' }, { name: 'version', type: 'integer' }] } },

  { kind: 'valueObject', context: 'modeling', id: 'table-ref-vo', data: { name: 'TableRef', aggregate: 'data-design', attributes: [{ name: 'database', type: 'string' }, { name: 'schema', type: 'string' }, { name: 'table', type: 'string', required: true }] } },
  { kind: 'valueObject', context: 'modeling', id: 'grain-vo', data: { name: 'Grain', aggregate: 'data-design', attributes: [{ name: 'subject', type: 'string', required: true }, { name: 'timeDimension', type: 'string' }, { name: 'dimensions', type: 'string[]' }] } },
  { kind: 'valueObject', context: 'modeling', id: 'partition-spec-vo', data: { name: 'PartitionSpec', aggregate: 'data-design', attributes: [{ name: 'field', type: 'string', required: true }, { name: 'granularity', type: 'string' }] } },

  { kind: 'invariant', context: 'modeling', ...i('design-grain-required', '每个数据设计必须明确 grain；说不清一行代表什么业务事实，不能进入开发。', 'data-design') },
  { kind: 'invariant', context: 'modeling', ...i('design-requirement-approved', '只有 gate=requirement 签收通过的工作项才允许产出 design 交付物。', 'data-design') },
  { kind: 'invariant', context: 'modeling', ...i('design-evidence-separate', 'DataMap、血缘、质量证据必须分开标注，不能相互冒充。', 'data-design') },
  { kind: 'invariant', context: 'modeling', ...i('design-target-required', '数据设计必须给出 target table；无目标表不得进入评审。', 'data-design') },
  { kind: 'invariant', context: 'modeling', ...i('metric-single-owner', '一个指标只有一个口径 owner；多个口径并列时必须先让用户确认。', 'metric-definition') },

  { kind: 'stateMachine', context: 'modeling', id: 'design-lifecycle', data: { name: '数据设计生命周期', aggregate: 'data-design', initialState: 'draft', terminalStates: ['approved', 'superseded'], states: [{ id: 'draft', name: '草稿' }, { id: 'in-review', name: '评审中' }, { id: 'approved', name: '已通过' }, { id: 'superseded', name: '已替代' }], transitions: [{ from: 'draft', to: 'in-review', on: 'submit-design' }, { from: 'in-review', to: 'draft', on: 'design-rejected', guard: '退回修改' }, { from: 'in-review', to: 'approved', on: 'signoff-design', guard: 'BA + SE 签收' }, { from: 'approved', to: 'superseded', on: 'supersede-design' }] } },
  c('prepare-design', 'modeling', 'PrepareDesign', { description: '根据已签收需求产出 design 交付物。' }),
  c('signoff-design', 'modeling', 'SignoffDesign', { description: '记录 design gate 的签收。' }),
  c('supersede-design', 'modeling', 'SupersedeDesign', { description: '以新设计替代已批准的旧设计。' }),
  c('define-metric', 'modeling', 'DefineMetric', { description: '定义一个指标口径。' }),
  e('design-prepared', 'modeling', 'DesignPrepared'),
  e('design-approved', 'modeling', 'DesignApproved'),
  e('design-superseded', 'modeling', 'DesignSuperseded'),
  e('metric-defined', 'modeling', 'MetricDefined'),
  { kind: 'service', context: 'modeling', id: 'design-validator', data: { name: '设计校验器', description: '校验 design payload 的 grain、target 与 DataMap / 血缘 / 质量证据是否完整。', operations: ['validateDesign'] } },
  { kind: 'repository', context: 'modeling', id: 'design-repository', data: { name: 'DesignRepository', aggregate: 'data-design', methods: ['findByWorkitem', 'save'] } },
  { kind: 'repository', context: 'modeling', id: 'metric-repository', data: { name: 'MetricRepository', aggregate: 'metric-definition', methods: ['findByName', 'save'] } },
  { kind: 'policy', context: 'modeling', id: 'design-review-policy', data: { name: '设计产物可评审', when: 'design-prepared', then: 'signoff-design', condition: 'grain、target、DataMap/血缘/质量证据齐全', description: '准备好的设计进入签收。' } },
  { kind: 'useCase', context: 'modeling', id: 'design-from-requirement', data: { name: '从需求产出数据设计', actor: '数据架构师', description: '把已签收的需求转成 design.yaml。', steps: ['读取需求与验收', '读取 DataMap 寻源、血缘、profile', '产 design.yaml', '评审并签收'], involves: ['data-design', 'term-grain', 'term-data-map'] } },
  { kind: 'useCase', context: 'modeling', id: 'define-metric', data: { name: '定义指标口径', actor: '数据架构师', description: '定义并确认指标的唯一口径与 owner。', steps: ['收集候选口径', '确认 grain 与 owner', '定义表达式'], involves: ['metric-definition'] } },
  { kind: 'decision', id: 'adr-evidence-separate', data: { title: 'DataMap、血缘、质量证据分开标注', context: 'modeling', decision: '三者不能互相冒充：DataMap、独立血缘、质量 profile 都要分开写来源和证据。', status: 'accepted', date: '2026-12-19' } },

  // ═════════════════════════════ development ═════════════════════════════
  { kind: 'glossary', context: 'development', ...g('term-development-package', '开发包', 'develop.yaml 是清单 + 验证摘要；实际产物是 sql / etl / schedule / api / ops / tests 多产物。', { aliases: ['develop'] }) },
  { kind: 'glossary', context: 'development', ...g('term-validation-attempt', '验证尝试', 'build / scan / deploy / test 的一次 attempt：status、error、action、evidence。', { aliases: ['attempt'] }) },
  { kind: 'glossary', context: 'development', ...g('term-must-not-change', '禁止变更项', 'mustNotChange：本次开发不得触碰的表、字段或口径。', { aliases: ['mustNotChange'] }) },
  { kind: 'glossary', context: 'development', ...g('term-se-review', 'SE 评审', 'gate=develop.code_review，由 SE 给出 approved / rejected。', { aliases: ['Code review'] }) },
  { kind: 'glossary', context: 'development', ...g('term-committer-merge', 'Committer 合入', 'gate=develop.merge 的合入记录：由 Committer 完成并记录 merged 与 commit。', { aliases: ['merge gate'] }) },
  { kind: 'glossary', context: 'development', ...g('term-rollback-plan', '回滚方案', '回滚到变更前状态的操作方案；进入数据 CICD 前必须可用。') },
  { kind: 'glossary', context: 'development', ...g('term-scan-blocking', '阻断扫描问题', 'scan 的 blocking 级别问题；存在则必须回流修复。') },

  { kind: 'aggregate', context: 'development', id: 'development-package', data: { name: '开发验证包', description: '一次开发验证的产物集合、验证尝试与合入门禁（Stage 4）。', root: 'development-package-entity', invariants: ['dev-build-pass', 'dev-scan-no-blocking', 'dev-test-evidence', 'dev-mustnotchange', 'dev-merge-requires-review', 'dev-rollback-required', 'dev-attempt-evidence'], stateMachine: 'development-lifecycle', commands: ['create-development-package', 'record-validation-attempt', 'submit-se-review', 'record-merge'], events: ['development-package-created', 'validation-attempt-recorded', 'se-review-approved', 'se-review-rejected', 'committer-merge-recorded'], services: ['development-artifact-checker'], repository: 'development-package-repository' } },

  { kind: 'entity', context: 'development', id: 'development-package-entity', data: { name: 'DevelopmentPackage', aggregate: 'development-package', isRoot: true, identity: ['packageId'], attributes: [{ name: 'packageId', type: 'string', required: true }, { name: 'workitemId', type: 'string', required: true }, { name: 'target', type: 'string' }, { name: 'branch', type: 'string' }, { name: 'status', type: 'string' }, { name: 'loop', type: 'integer' }, { name: 'artifacts', type: 'ArtifactEntry[]' }, { name: 'validation', type: 'ValidationAttempt[]' }, { name: 'review', type: 'ReviewRecord[]' }, { name: 'merge', type: 'CommitRecord' }, { name: 'mustNotChange', type: 'string[]' }, { name: 'rollback', type: 'string' }, { name: 'gaps', type: 'string[]' }] } },
  { kind: 'entity', context: 'development', id: 'validation-attempt-entity', data: { name: 'ValidationAttempt', aggregate: 'development-package', identity: ['attemptId'], attributes: [{ name: 'attemptId', type: 'string', required: true }, { name: 'kind', type: 'string', description: 'build / scan / deploy / test' }, { name: 'status', type: 'string' }, { name: 'error', type: 'string' }, { name: 'action', type: 'string' }, { name: 'evidence', type: 'string' }] } },
  { kind: 'entity', context: 'development', id: 'review-record-entity', data: { name: 'ReviewRecord', aggregate: 'development-package', identity: ['gate', 'reviewer'], attributes: [{ name: 'gate', type: 'string', description: 'develop.code_review / develop.merge' }, { name: 'role', type: 'string', description: 'SE / Committer' }, { name: 'status', type: 'string' }, { name: 'reviewer', type: 'string' }] } },
  { kind: 'entity', context: 'development', id: 'commit-record-entity', data: { name: 'CommitRecord', aggregate: 'development-package', identity: ['commit'], attributes: [{ name: 'commit', type: 'string', required: true }, { name: 'branch', type: 'string' }, { name: 'reviewer', type: 'string' }] } },
  { kind: 'valueObject', context: 'development', id: 'commit-ref-vo', data: { name: 'CommitRef', aggregate: 'development-package', attributes: [{ name: 'repository', type: 'string' }, { name: 'branch', type: 'string' }, { name: 'commit', type: 'string', required: true }] } },
  { kind: 'valueObject', context: 'development', id: 'artifact-entry-vo', data: { name: 'ArtifactEntry', aggregate: 'development-package', attributes: [{ name: 'kind', type: 'string', description: 'sql / etl / schedule / api / ops / tests' }, { name: 'path', type: 'string', required: true }, { name: 'digest', type: 'string' }] } },

  { kind: 'invariant', context: 'development', ...i('dev-build-pass', '进入 SE 评审前，最近一次 build attempt 必须通过。', 'development-package') },
  { kind: 'invariant', context: 'development', ...i('dev-scan-no-blocking', 'scan 不得存在 blocking；有 blocking 必须回流修复。', 'development-package') },
  { kind: 'invariant', context: 'development', ...i('dev-test-evidence', 'test 必须有 automated 或 manual 记录；没有自动化不得伪装通过。', 'development-package') },
  { kind: 'invariant', context: 'development', ...i('dev-mustnotchange', 'mustNotChange 列出的对象不得被本次开发修改。', 'development-package') },
  { kind: 'invariant', context: 'development', ...i('dev-merge-requires-review', '只有 SE 评审 approved 且 Committer 记录 merged 后，工作项才能进入数据 CICD。', 'development-package') },
  { kind: 'invariant', context: 'development', ...i('dev-rollback-required', '进入数据 CICD 前必须有可用的回滚方案。', 'development-package') },
  { kind: 'invariant', context: 'development', ...i('dev-attempt-evidence', '每次 attempt 必须记录 status、error、action、evidence。', 'development-package') },

  { kind: 'stateMachine', context: 'development', id: 'development-lifecycle', data: { name: '开发验证生命周期', aggregate: 'development-package', initialState: 'pending', terminalStates: ['merged'], states: [{ id: 'pending', name: '待开发' }, { id: 'verifying', name: '验证中' }, { id: 'review', name: 'SE 评审中' }, { id: 'merged', name: '已合入' }, { id: 'changes-requested', name: '待修复' }], transitions: [{ from: 'pending', to: 'verifying', on: 'record-validation-attempt' }, { from: 'verifying', to: 'review', on: 'submit-se-review', guard: 'build 通过、scan 无 blocking、test 有记录' }, { from: 'verifying', to: 'changes-requested', on: 'validation-failed', guard: '任一 validation 失败' }, { from: 'changes-requested', to: 'verifying', on: 'record-validation-attempt' }, { from: 'review', to: 'merged', on: 'record-merge', guard: 'SE 评审 approved、Committer 合入 merged' }, { from: 'review', to: 'changes-requested', on: 'se-review-rejected' }] } },
  c('create-development-package', 'development', 'CreateDevelopmentPackage', { description: '创建一次开发验证的产物包。' }),
  c('record-validation-attempt', 'development', 'RecordValidationAttempt', { description: '记录 build / scan / deploy / test 的一次 attempt。' }),
  c('submit-se-review', 'development', 'SubmitSeReview', { description: '提交 SE 评审。' }),
  c('record-merge', 'development', 'RecordMerge', { description: '记录 Committer 的合入与 commit。' }),
  e('development-package-created', 'development', 'DevelopmentPackageCreated'),
  e('validation-attempt-recorded', 'development', 'ValidationAttemptRecorded'),
  e('se-review-approved', 'development', 'SeReviewApproved'),
  e('se-review-rejected', 'development', 'SeReviewRejected'),
  e('committer-merge-recorded', 'development', 'CommitterMergeRecorded'),
  { kind: 'service', context: 'development', id: 'development-artifact-checker', data: { name: '开发产物检查器', description: '检查多产物清单、mustNotChange 与 validation attempt。', operations: ['checkArtifacts'] } },
  { kind: 'repository', context: 'development', id: 'development-package-repository', data: { name: 'DevelopmentPackageRepository', aggregate: 'development-package', methods: ['findByWorkitem', 'save'] } },
  { kind: 'policy', context: 'development', id: 'validation-to-review', data: { name: '验证通过后发起评审', when: 'validation-attempt-recorded', then: 'submit-se-review', condition: 'build 通过、scan 无 blocking、test 有记录', description: '满足这些条件才可进入 SE 评审。' } },
  { kind: 'useCase', context: 'development', id: 'develop-and-verify', data: { name: '开发并验证数据交付物', actor: '数据开发工程师', description: '生成多产物并完成 Stage 4 的验证与合入。', steps: ['读 design / tech-plan', '生成 sql / etl / schedule / api / ops / tests', '记录 build / scan / deploy / test attempts', 'SE 评审 → Committer 合入'], involves: ['development-package', 'validation-attempt-entity'] } },
  { kind: 'useCase', context: 'development', id: 'fix-scan-blocking', data: { name: '修复 scan blocking', actor: '数据开发工程师', description: 'scan 有 blocking 时回流修复。', steps: ['读取 scan 报告', '修 SQL / ETL', '重跑 build 与 scan'], involves: ['development-package', 'dev-scan-no-blocking'] } },
  { kind: 'decision', id: 'adr-no-auto-merge', data: { title: '合入与回滚在 DataOps 之外', context: 'development', decision: 'DataOps 不执行 merge 或回滚；外部 Committer 合入后只记录 review 与 commit。', status: 'accepted', date: '2026-12-19' } },

  // ═════════════════════════════ data-cicd ═════════════════════════════
  { kind: 'glossary', context: 'data-cicd', ...g('term-data-cicd', '数据 CICD', 'Stage 5：对已合入 Stage 4 的交付物，一次执行 build / scan / test / package 的流水线，并产出可追溯制品。', { aliases: ['Data CI/CD'] }) },
  { kind: 'glossary', context: 'data-cicd', ...g('term-pipeline-run', '流水线运行', '一次数据 CICD 的完整运行记录，包含 build / scan / test / package 四个 step 和最终状态。', { aliases: ['PipelineRun'] }) },
  { kind: 'glossary', context: 'data-cicd', ...g('term-artifact-bundle', '制品包', '从本次 pipeline run 生成的 tar.gz，包含 manifest.json 与 checksums.txt；文件名形如 dataops-<target>-<version>.tar.gz。', { aliases: ['ArtifactBundle'] }) },
  { kind: 'glossary', context: 'data-cicd', ...g('term-manifest', '清单', 'manifest.json：描述制品文件列表、来源、commit 与 runId。') },
  { kind: 'glossary', context: 'data-cicd', ...g('term-checksum', '校验和', 'checksums.txt 中的摘要，用于校验制品与 manifest 完整性。') },
  { kind: 'glossary', context: 'data-cicd', ...g('term-stage5-pass', 'Stage 5 通过', '数据 CICD 阶段通过：pipeline 成功 + 制品包已生成；外部环境状态不是门禁。') },
  { kind: 'glossary', context: 'data-cicd', ...g('term-environment-status', '外部环境状态', '外部发布平台 dev→sit→uat→beta→gamma 的只读状态快照。') },
  { kind: 'glossary', context: 'data-cicd', ...g('term-external-approval', '外部审批', '公司发布平台的审批 ID 与状态；DataOps 只记录，不伪造，也不使用 DSH 原生 approval。') },
  { kind: 'glossary', context: 'data-cicd', ...g('term-pipeline-step', '流水线步骤', 'build / scan / test / package 四步之一：有状态、尝试次数和日志。') },
  { kind: 'glossary', context: 'data-cicd', ...g('term-blocking-finding', '阻断问题', 'scan 或测试中必须修复的问题；存在时不得产出 Stage 5 pass。') },

  { kind: 'aggregate', context: 'data-cicd', id: 'pipeline-run', data: { name: '流水线运行', description: '一次数据 CICD 的执行实例，是 Stage 5 的事实来源。', root: 'pipeline-run-entity', invariants: ['cicd-needs-merged', 'cicd-blocking-scan', 'cicd-stage5-boundary', 'cicd-provenance', 'cicd-no-fake-approval', 'cicd-no-rollback', 'cicd-pipeline-four-steps'], stateMachine: 'pipeline-run-lifecycle', commands: ['trigger-pipeline', 'complete-stage-5', 'record-external-approval', 'observe-deployment-status', 'return-to-development'], events: ['pipeline-run-started', 'pipeline-run-succeeded', 'pipeline-run-failed', 'deployment-status-observed', 'external-approval-recorded'], services: ['pipeline-orchestrator'], repository: 'pipeline-run-repository' } },
  { kind: 'aggregate', context: 'data-cicd', id: 'artifact-bundle', data: { name: '制品包', description: '数据 CICD 的官方交付对象：tar.gz + manifest.json + checksums.txt。', root: 'artifact-bundle-entity', invariants: ['cicd-artifact-complete', 'cicd-no-dev-artifact'], commands: ['package-artifact'], events: ['artifact-packaged'], services: ['artifact-packager', 'checksum-service'], repository: 'artifact-repository' } },

  { kind: 'entity', context: 'data-cicd', id: 'pipeline-run-entity', data: { name: 'PipelineRun', aggregate: 'pipeline-run', isRoot: true, identity: ['runId'], attributes: [{ name: 'runId', type: 'string', required: true }, { name: 'workitemId', type: 'string', required: true }, { name: 'target', type: 'string', required: true }, { name: 'version', type: 'string' }, { name: 'commit', type: 'string', required: true }, { name: 'status', type: 'string' }, { name: 'startedAt', type: 'string' }, { name: 'finishedAt', type: 'string' }, { name: 'pipelineVersion', type: 'string' }] } },
  { kind: 'entity', context: 'data-cicd', id: 'pipeline-step-entity', data: { name: 'PipelineStep', aggregate: 'pipeline-run', identity: ['stepId'], attributes: [{ name: 'stepId', type: 'string', required: true }, { name: 'kind', type: 'string', description: 'build / scan / test / package' }, { name: 'status', type: 'string' }, { name: 'attempt', type: 'integer' }, { name: 'error', type: 'string' }, { name: 'logPath', type: 'string' }] } },
  { kind: 'entity', context: 'data-cicd', id: 'artifact-bundle-entity', data: { name: 'ArtifactBundle', aggregate: 'artifact-bundle', isRoot: true, identity: ['artifactId'], attributes: [{ name: 'artifactId', type: 'string', required: true }, { name: 'name', type: 'string', description: 'dataops-<target>-<version>.tar.gz' }, { name: 'target', type: 'string' }, { name: 'version', type: 'string' }, { name: 'digest', type: 'Digest' }, { name: 'manifestPath', type: 'string' }, { name: 'checksumsPath', type: 'string' }, { name: 'createdAt', type: 'string' }] } },
  { kind: 'entity', context: 'data-cicd', id: 'external-approval-entity', data: { name: 'ExternalApproval', aggregate: 'pipeline-run', identity: ['approvalId'], attributes: [{ name: 'approvalId', type: 'string', required: true }, { name: 'status', type: 'string' }, { name: 'observedAt', type: 'string' }, { name: 'source', type: 'string' }] } },
  { kind: 'valueObject', context: 'data-cicd', id: 'digest-vo', data: { name: 'Digest', aggregate: 'artifact-bundle', attributes: [{ name: 'algorithm', type: 'string' }, { name: 'value', type: 'string', required: true }] } },
  { kind: 'valueObject', context: 'data-cicd', id: 'cicd-commit-ref-vo', data: { name: 'CommitRef', aggregate: 'pipeline-run', attributes: [{ name: 'repository', type: 'string' }, { name: 'branch', type: 'string' }, { name: 'commit', type: 'string', required: true }] } },
  { kind: 'valueObject', context: 'data-cicd', id: 'deployment-status-vo', data: { name: 'DeploymentStatus', attributes: [{ name: 'environment', type: 'string', description: 'dev / sit / uat / beta / gamma' }, { name: 'state', type: 'string' }, { name: 'observedAt', type: 'string' }] } },
  { kind: 'valueObject', context: 'data-cicd', id: 'artifact-ref-vo', data: { name: 'ArtifactRef', aggregate: 'artifact-bundle', attributes: [{ name: 'name', type: 'string' }, { name: 'path', type: 'string' }, { name: 'digest', type: 'string' }] } },

  { kind: 'invariant', context: 'data-cicd', ...i('cicd-needs-merged', '触发数据 CICD 前必须已确认 Stage 4 已合入，并记录 commit；未合入不能触发。', 'pipeline-run') },
  { kind: 'invariant', context: 'data-cicd', ...i('cicd-blocking-scan', 'scan 有 blocking 时不得生成 Stage 5 官方制品，Stage 5 不得 pass。', 'pipeline-run') },
  { kind: 'invariant', context: 'data-cicd', ...i('cicd-stage5-boundary', 'Stage 5 pass 以 pipeline 成功 + 制品包生成为界；外部环境状态不是 DataOps 门禁。', 'pipeline-run') },
  { kind: 'invariant', context: 'data-cicd', ...i('cicd-provenance', 'pipeline run、commit、manifest、checksums 和 digest 必须能互相追溯。', 'pipeline-run') },
  { kind: 'invariant', context: 'data-cicd', ...i('cicd-no-fake-approval', '外部审批 ID / 状态只记录，不伪造审批。', 'pipeline-run') },
  { kind: 'invariant', context: 'data-cicd', ...i('cicd-no-rollback', 'DataOps 不执行回滚；回滚由外部发布平台负责。', 'pipeline-run') },
  { kind: 'invariant', context: 'data-cicd', ...i('cicd-pipeline-four-steps', '一次成功的 PipelineRun 必须完成 build、scan、test、package 四个 step；任一步失败则整个 run 失败。', 'pipeline-run') },
  { kind: 'invariant', context: 'data-cicd', ...i('cicd-artifact-complete', '制品包必须同时包含 manifest.json 与 checksums.txt，manifest 与 checksum 完整。', 'artifact-bundle') },
  { kind: 'invariant', context: 'data-cicd', ...i('cicd-no-dev-artifact', '不得把 Stage 4 开发产物冒充 Stage 5 官方制品；官方制品只能由数据 CICD 生成。', 'artifact-bundle') },

  { kind: 'stateMachine', context: 'data-cicd', id: 'pipeline-run-lifecycle', data: { name: '数据 CICD 流水线生命周期', aggregate: 'pipeline-run', initialState: 'created', terminalStates: ['succeeded', 'failed', 'blocked'], states: [{ id: 'created', name: '已创建' }, { id: 'building', name: '构建中' }, { id: 'scanning', name: '扫描中' }, { id: 'testing', name: '测试中' }, { id: 'packaging', name: '打包中' }, { id: 'succeeded', name: '成功' }, { id: 'failed', name: '失败' }, { id: 'blocked', name: '阻断' }], transitions: [{ from: 'created', to: 'building', on: 'start-build', guard: 'Stage 4 已合入' }, { from: 'building', to: 'scanning', on: 'build-pass', guard: 'build 成功' }, { from: 'building', to: 'failed', on: 'build-fail' }, { from: 'scanning', to: 'testing', on: 'scan-pass', guard: 'scan 无 blocking' }, { from: 'scanning', to: 'blocked', on: 'scan-blocking', guard: '存在 blocking finding' }, { from: 'testing', to: 'packaging', on: 'test-pass', guard: '存在 automated 或 manual 测试记录' }, { from: 'testing', to: 'failed', on: 'test-fail' }, { from: 'packaging', to: 'succeeded', on: 'artifact-packaged', guard: 'manifest 与 checksums 完整' }, { from: 'packaging', to: 'failed', on: 'package-fail' }] } },

  c('trigger-pipeline', 'data-cicd', 'TriggerPipeline', { description: '触发一次数据 CICD（Stage 5）。' }),
  c('package-artifact', 'data-cicd', 'PackageArtifact', { description: '打制品包，生成 manifest.json 与 checksums.txt。' }),
  c('complete-stage-5', 'data-cicd', 'CompleteStage5', { description: '记录 Stage 5 通过。' }),
  c('record-external-approval', 'data-cicd', 'RecordExternalApproval', { description: '只记录外部审批 ID 与状态，不伪造审批。' }),
  c('observe-deployment-status', 'data-cicd', 'ObserveDeploymentStatus', { description: '只读获取外部环境状态并记录快照。' }),
  c('return-to-development', 'data-cicd', 'ReturnToDevelopment', { description: 'scan blocking 时回流 Stage 4 修复。' }),
  e('pipeline-run-started', 'data-cicd', 'PipelineRunStarted'),
  e('pipeline-run-succeeded', 'data-cicd', 'PipelineRunSucceeded'),
  e('pipeline-run-failed', 'data-cicd', 'PipelineRunFailed'),
  e('artifact-packaged', 'data-cicd', 'ArtifactPackaged'),
  e('deployment-status-observed', 'data-cicd', 'DeploymentStatusObserved'),
  e('external-approval-recorded', 'data-cicd', 'ExternalApprovalRecorded'),
  { kind: 'service', context: 'data-cicd', id: 'pipeline-orchestrator', data: { name: '数据 CICD 编排器', description: '一次运行中依次执行 build → scan → test → package，并记录每一步。', operations: ['orchestrate'] } },
  { kind: 'service', context: 'data-cicd', id: 'checksum-service', data: { name: '校验和服务', description: '计算与验证制品 digest 和 checksums.txt。', operations: ['digest', 'verify'] } },
  { kind: 'service', context: 'data-cicd', id: 'artifact-packager', data: { name: '制品打包器', description: '把制品文件、manifest.json、checksums.txt 打成一个 tar.gz。', operations: ['package', 'manifest', 'checksums'] } },
  { kind: 'repository', context: 'data-cicd', id: 'pipeline-run-repository', data: { name: 'PipelineRunRepository', aggregate: 'pipeline-run', methods: ['findByRunId', 'save'] } },
  { kind: 'repository', context: 'data-cicd', id: 'artifact-repository', data: { name: 'ArtifactRepository', aggregate: 'artifact-bundle', methods: ['findByDigest', 'save'] } },
  { kind: 'policy', context: 'data-cicd', id: 'cicd-success-completes-stage5', data: { name: 'pipeline 成功完成 Stage 5', when: 'pipeline-run-succeeded', then: 'complete-stage-5', condition: 'pipeline 成功且制品包已生成', description: 'Stage 5 的通过边界。' } },
  { kind: 'policy', context: 'data-cicd', id: 'cicd-blocking-return', data: { name: 'blocking scan 回流开发', when: 'pipeline-run-failed', then: 'return-to-development', condition: '失败由 scan blocking 引起', description: 'scan blocking 不能进入制品阶段，必须回流 Stage 4。' } },
  { kind: 'useCase', context: 'data-cicd', id: 'run-data-cicd', data: { name: '执行一次数据 CICD', actor: 'DataOps Agent', description: 'Stage 5 的端到端执行：确认合入、触发一次 pipeline、查看制品并读取环境状态。', steps: ['确认 Stage 4 已合入', '触发 dataops_cicd_pipeline 一次跑 build/scan/test/package', '展示 pipeline run、制品包、digest、manifest/checksum、日志', '读取外部环境状态（只读）'], involves: ['pipeline-run', 'artifact-bundle'] } },
  { kind: 'useCase', context: 'data-cicd', id: 'handle-blocking-scan', data: { name: '处理数据 CICD 的 blocking scan', actor: 'DataOps Agent', description: 'blocking scan 回流 Stage 4。', steps: ['记录 pipeline 失败', '查看 scan blocking', '回流 Stage 4 修复', '重新触发 pipeline'], involves: ['pipeline-run', 'cicd-blocking-scan'] } },
  { kind: 'useCase', context: 'data-cicd', id: 'observe-external-deployment', data: { name: '读取外部环境状态', actor: 'DataOps Agent', description: '只读展示 dev→sit→uat→beta→gamma 状态。', steps: ['读取外部发布平台状态', '记录快照', '不对状态做门禁判断'], involves: ['deployment-status-readmodel'] } },
  { kind: 'readModel', context: 'data-cicd', id: 'deployment-status-readmodel', data: { name: '外部环境部署状态', description: '只读快照：dev → sit → uat → beta → gamma 的部署状态。只用于展示，不是 DataOps 门禁。' } },
  { kind: 'decision', id: 'adr-cicd-boundary', data: { title: 'Stage 5 pass 的边界', context: 'data-cicd', decision: 'Stage 5 pass 只以 pipeline 成功 + 制品包生成为界；外部环境状态不是门禁。', status: 'accepted', date: '2026-12-19' } },
  { kind: 'decision', id: 'adr-no-dsh-approval', data: { title: '数据 CICD 不使用 DSH 原生 approval', context: 'data-cicd', decision: '外部发布审批归公司发布平台，DataOps 只记录 ID 与状态，不使用 DSH 原生 approval。', status: 'accepted', date: '2026-12-19' } },
  { kind: 'decision', id: 'adr-official-artifact', data: { title: '只有数据 CICD 生成的制品是官方制品', context: 'data-cicd', decision: 'Stage 4 开发产物不得冒充 Stage 5 官方制品；官方制品只由数据 CICD 生成。', status: 'accepted', date: '2026-12-19' } },
  { kind: 'decision', id: 'adr-no-rollback', data: { title: 'DataOps 不执行回滚', context: 'data-cicd', decision: 'DataOps 不执行回滚；回滚由外部发布平台负责，只在发布前确认回滚可用。', status: 'accepted', date: '2026-12-19' } },

  // ═════════════════════════════ runtime-quality ═════════════════════════════
  { kind: 'glossary', context: 'runtime-quality', ...g('term-data-run', '数据运行实例', '一次调度触发的数据任务运行；有状态与失败证据。', { aliases: ['DataRun'] }) },
  { kind: 'glossary', context: 'runtime-quality', ...g('term-quality-rule', '质量规则', '对数据集 / 字段的断言与阈值，必须有 owner。', { aliases: ['QualityRule'] }) },
  { kind: 'glossary', context: 'runtime-quality', ...g('term-data-incident', '数据事故', '数据错误、延迟或质量告警形成的事件；触发排障旁路。', { aliases: ['DataIncident'] }) },
  { kind: 'glossary', context: 'runtime-quality', ...g('term-incident-triage', '排障旁路', 'read_logs → pipeline-debug → incident；先止血再根因。') },
  { kind: 'glossary', context: 'runtime-quality', ...g('term-sla', 'SLA', '交付或运行时间的承诺；违反 SLA 是事故严重度输入。') },

  { kind: 'aggregate', context: 'runtime-quality', id: 'data-run', data: { name: '数据运行实例', description: '调度触发的一次运行；失败可开事故并回流交付流程。', root: 'data-run-entity', invariants: ['run-failed-has-error', 'run-terminal-immutable'], stateMachine: 'data-run-lifecycle', commands: ['start-data-run', 'record-run-result'], events: ['data-run-started', 'data-run-succeeded', 'data-run-failed'], services: ['incident-triage'], repository: 'data-run-repository' } },
  { kind: 'aggregate', context: 'runtime-quality', id: 'quality-rule', data: { name: '质量规则', description: '对数据集/字段的断言与阈值。', root: 'quality-rule-entity', invariants: ['quality-rule-owner-required', 'quality-rule-threshold-required'], commands: ['define-quality-rule'], events: ['quality-rule-defined'], repository: 'quality-rule-repository' } },

  { kind: 'entity', context: 'runtime-quality', id: 'data-run-entity', data: { name: 'DataRun', aggregate: 'data-run', isRoot: true, identity: ['runId'], attributes: [{ name: 'runId', type: 'string', required: true }, { name: 'dataset', type: 'string', required: true }, { name: 'scheduledAt', type: 'string' }, { name: 'status', type: 'string' }, { name: 'error', type: 'string' }, { name: 'incidentId', type: 'string' }] } },
  { kind: 'entity', context: 'runtime-quality', id: 'quality-rule-entity', data: { name: 'QualityRule', aggregate: 'quality-rule', isRoot: true, identity: ['ruleId'], attributes: [{ name: 'ruleId', type: 'string', required: true }, { name: 'dataset', type: 'string' }, { name: 'field', type: 'string' }, { name: 'expectation', type: 'string' }, { name: 'threshold', type: 'QualityThreshold' }, { name: 'owner', type: 'string' }, { name: 'severity', type: 'string' }] } },
  { kind: 'entity', context: 'runtime-quality', id: 'data-incident-entity', data: { name: 'DataIncident', aggregate: 'data-run', identity: ['incidentId'], attributes: [{ name: 'incidentId', type: 'string', required: true }, { name: 'runId', type: 'string', required: true }, { name: 'severity', type: 'string' }, { name: 'status', type: 'string' }, { name: 'summary', type: 'string' }, { name: 'evidence', type: 'string' }] } },
  { kind: 'valueObject', context: 'runtime-quality', id: 'quality-threshold-vo', data: { name: 'QualityThreshold', aggregate: 'quality-rule', attributes: [{ name: 'operator', type: 'string', required: true }, { name: 'value', type: 'number', required: true }] } },
  { kind: 'valueObject', context: 'runtime-quality', id: 'sla-vo', data: { name: 'Sla', attributes: [{ name: 'target', type: 'string' }, { name: 'unit', type: 'string' }] } },

  { kind: 'invariant', context: 'runtime-quality', ...i('run-failed-has-error', 'failed 的 DataRun 必须有 error 与日志证据。', 'data-run') },
  { kind: 'invariant', context: 'runtime-quality', ...i('run-terminal-immutable', 'DataRun 一旦到达 succeeded / failed，状态和结果不可修改，只能新建一次运行。', 'data-run') },
  { kind: 'invariant', context: 'runtime-quality', ...i('quality-rule-owner-required', '质量规则必须有 owner。', 'quality-rule') },
  { kind: 'invariant', context: 'runtime-quality', ...i('quality-rule-threshold-required', '质量规则必须给出可判定的阈值与比较算子。', 'quality-rule') },
  { kind: 'invariant', context: 'runtime-quality', ...i('incident-requires-evidence', 'DataIncident 必须引用 run 与至少一条证据。', 'data-run') },

  { kind: 'stateMachine', context: 'runtime-quality', id: 'data-run-lifecycle', data: { name: '数据运行生命周期', aggregate: 'data-run', initialState: 'pending', terminalStates: ['succeeded', 'failed'], states: [{ id: 'pending', name: '待运行' }, { id: 'running', name: '运行中' }, { id: 'succeeded', name: '成功' }, { id: 'failed', name: '失败' }], transitions: [{ from: 'pending', to: 'running', on: 'start-data-run' }, { from: 'running', to: 'succeeded', on: 'record-run-result', guard: '运行成功' }, { from: 'running', to: 'failed', on: 'record-run-result', guard: '运行失败' }] } },
  c('start-data-run', 'runtime-quality', 'StartDataRun', { description: '开始一次数据运行。' }),
  c('record-run-result', 'runtime-quality', 'RecordRunResult', { description: '记录运行结果。' }),
  c('define-quality-rule', 'runtime-quality', 'DefineQualityRule', { description: '定义一条质量规则。' }),
  c('open-incident', 'runtime-quality', 'OpenIncident', { description: '因运行失败或质量告警打开数据事故。' }),
  e('data-run-started', 'runtime-quality', 'DataRunStarted'),
  e('data-run-succeeded', 'runtime-quality', 'DataRunSucceeded'),
  e('data-run-failed', 'runtime-quality', 'DataRunFailed'),
  e('quality-rule-defined', 'runtime-quality', 'QualityRuleDefined'),
  e('incident-opened', 'runtime-quality', 'IncidentOpened'),
  { kind: 'service', context: 'runtime-quality', id: 'incident-triage', data: { name: '数据事故排障服务', description: 'read_logs → pipeline-debug → incident；先止血再根因。', operations: ['triage'] } },
  { kind: 'repository', context: 'runtime-quality', id: 'data-run-repository', data: { name: 'DataRunRepository', aggregate: 'data-run', methods: ['findByRunId', 'save'] } },
  { kind: 'repository', context: 'runtime-quality', id: 'quality-rule-repository', data: { name: 'QualityRuleRepository', aggregate: 'quality-rule', methods: ['findByDataset', 'save'] } },
  { kind: 'policy', context: 'runtime-quality', id: 'failed-run-opens-incident', data: { name: '运行失败打开事故', when: 'data-run-failed', then: 'open-incident', condition: '存在 SLA 违背或质量规则失败', description: '失败运行会触发数据事故排障。' } },
  { kind: 'useCase', context: 'runtime-quality', id: 'debug-failed-run', data: { name: '排查失败的数据运行', actor: 'DataOps Agent', description: '失败运行的排障旁路。', steps: ['read_logs 读取日志', 'pipeline-debug 定位根因', '先止血', '产出 incident 交付物', '回流 workitem'], involves: ['data-run', 'data-incident-entity', 'incident-triage'] } },
  { kind: 'decision', id: 'adr-triage-first', data: { title: '排障先止血、再根因', context: 'runtime-quality', decision: '数据事故先止血再根因；事故交付物为 incident，排障后回流工作项。', status: 'accepted', date: '2026-12-19' } },
]

for (let idx = 0; idx < items.length; idx++) {
  const it = items[idx]
  if (!it || !it.kind || it.data !== undefined) continue
  const { kind, context, id, ...data } = it
  items[idx] = { kind, ...(context !== undefined ? { context } : {}), ...(id !== undefined ? { id } : {}), data }
}
const badItems = items.map((it, idx) => ({ idx, it })).filter(({ it }) => !it || it.kind === undefined || !it.data || typeof it.data !== 'object' || Array.isArray(it.data));
if (badItems.length) { console.log('BAD ITEMS AT', badItems.slice(0, 20).map(x => ({ idx: x.idx, kind: x.it && x.it.kind, id: x.it && x.it.id, keys: x.it && Object.keys(x.it) }))); process.exit(1) }
const result = await upsertEntries(root, { items })
console.log('upsert', JSON.stringify(result).slice(0, 1500))
const model = await loadModel(root)
const validation = validateModel(model)
console.log('validation', validation.ok, 'errors', validation.errorCount, 'warnings', validation.warningCount)
console.log(JSON.stringify(validation.issues.slice(0, 40), null, 2).slice(0, 5000))
if (!validation.ok) process.exitCode = 1
