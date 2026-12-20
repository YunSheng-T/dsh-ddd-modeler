<!-- 本文件由 dsh-ddd-modeler 从 .ddd/ YAML 生成。请修改 YAML 后重新调用 ddd_render；不要手改本文件。 -->

# 数据交付流程

> `context: delivery-flow` · 核心域 · active · 数据源：[contexts/delivery-flow.yaml](contexts/delivery-flow.yaml)

DataOps 工作项从需求到数据 CICD 的阶段、门禁与签收，是端到端交付的主线。

**Owner**：data-platform

**标签**：dataops、workflow


## 通用语言（Ubiquitous Language）

| 术语 | 定义 | 别名 | 反例 | 状态 |
| --- | --- | --- | --- | --- |
| 工作项 | 跨多轮、会产生交付物的任务容器：workitems/<YYYY-MM-DD>-<slug>/，保存状态、阶段和交付物索引。 | WorkItem | — | accepted |
| 阶段 | DataOps 工作项所处的交付阶段：requirement、design、analysis、solution、tech-plan、develop、data-cicd；Stage 6 不在本版范围。 | Stage | — | accepted |
| 门禁 | 阶段推进前必须通过的检查点；有 gate、role、status 与签收记录。 | Gate | — | accepted |
| 签收 | 对某个 gate 的显式通过记录；只认用户轮次里的【签收】内容，不可自签。 | Sign-off | — | accepted |
| 阻断缺口 | severity=blocking 且未关闭的缺口；存在时不得推进到下一阶段。 | blocking gap | — | accepted |
| 阶段交付物 | 落在 deliverables/<stage>/ 的 YAML 交付物与证据，例如 requirement.yaml、design.yaml、develop.yaml、cicd.yaml。 | Deliverable | — | accepted |

## 聚合（Aggregate）

### 工作项 · `workitem`

工作项聚合：阶段、门禁、缺口和交付物索引的一致性边界。

- **聚合根**：`workitem-entity` · WorkItem
- **不变量**：`flow-gate-required` · 阶段推进前，目标 gate 必须有 approved 的签收记录；缺 gate 不得前进。<br>`flow-stage-order` · 阶段只能按 requirement → design → analysis → solution → tech-plan → develop → data-cicd → done 推进；唯一例外是 data-cicd 的 blocking scan 回流到 develop。<br>`flow-cicd-requires-merge` · 进入数据 CICD 前，gate=develop.merge 必须已经 merged，且 commit 已记录。<br>`flow-blocking-gap-stops` · 存在未关闭的 blocking gap 时，不得推进到下一阶段。<br>`flow-no-self-signoff` · 签收人不能是当前交付物提交人；签收只认用户轮次中的明确记录。
- **状态机**：`workitem-lifecycle`
- **命令**：`create-workitem` · CreateWorkItem<br>`advance-stage` · AdvanceStage<br>`record-signoff` · RecordSignoff<br>`open-gap` · OpenGap<br>`close-gap` · CloseGap
- **领域事件**：`workitem-created` · WorkitemCreated<br>`gate-signed` · GateSigned<br>`stage-advanced` · StageAdvanced<br>`gap-opened` · GapOpened<br>`gap-closed` · GapClosed
- **领域服务**：`stage-gate-service` · 阶段门禁服务
- **仓储**：`workitem-repository`

**实体**：

| id | 名称 | 根 | 标识字段 | 属性 | 说明 |
| --- | --- | --- | --- | --- | --- |
| workitem-entity | WorkItem | ✓ | workitemId | `workitemId:string!`<br>`title:string!`<br>`stage:Stage`<br>`owner:string`<br>`requester:string`<br>`priority:string`<br>`status:string`<br>`currentIteration:integer` | 一个跨轮次的数据需求/变更任务。 |
| gate-record-entity | GateRecord | — | gate | `gate:string!` — requirement / design / develop.code_review / develop.merge<br>`role:string` — BA / SE / Committer / 需求方<br>`status:string` — pending / approved / rejected<br>`signer:string`<br>`signedAt:string`<br>`evidence:string` | 一个 gate 的签收记录。 |
| gap-entity | Gap | — | gapId | `gapId:string!`<br>`severity:string` — blocking / non-blocking / execution-blocking<br>`status:string` — open / closed<br>`stage:string`<br>`description:string` | 未满足的需求、证据或执行缺口。 |

**值对象**：

| id | 名称 | 属性 | 说明 |
| --- | --- | --- | --- |
| stage-state-vo | StageState | `stage:string!`<br>`substage:string`<br>`status:string` | — |
| signoff-vo | Signoff | `gate:string!`<br>`role:string`<br>`status:string`<br>`signer:string`<br>`signedAt:string` | — |

### 交付物台账 · `deliverable-ledger`

按工作项记录阶段交付物与 ArtifactRevision；审计与阶段卡都引用这里。

- **聚合根**：`deliverable-ledger-entity` · DeliverableLedger
- **不变量**：`ledger-revision-immutable` · 已记录的 ArtifactRevision 内容不可变；修改必须产生新的 revision。
- **命令**：`record-deliverable` · RecordDeliverable
- **领域事件**：`deliverable-recorded` · DeliverableRecorded
- **领域服务**：`deliverable-ledger-service` · 交付物台账服务
- **仓储**：`deliverable-ledger-repository`

**实体**：

| id | 名称 | 根 | 标识字段 | 属性 | 说明 |
| --- | --- | --- | --- | --- | --- |
| deliverable-ledger-entity | DeliverableLedger | ✓ | workitemId | `workitemId:string!`<br>`revisions:DeliverableRevision[]` | — |
| deliverable-revision-entity | DeliverableRevision | — | revisionId | `revisionId:string!`<br>`kind:string`<br>`path:string`<br>`revision:integer`<br>`createdAt:string` | — |

## 不变量与业务规则（Invariant）

| id | 陈述 | 范围 | 类型 | 级别 | 状态 |
| --- | --- | --- | --- | --- | --- |
| flow-gate-required | 阶段推进前，目标 gate 必须有 approved 的签收记录；缺 gate 不得前进。 | workitem | invariant | must | accepted |
| flow-stage-order | 阶段只能按 requirement → design → analysis → solution → tech-plan → develop → data-cicd → done 推进；唯一例外是 data-cicd 的 blocking scan 回流到 develop。 | workitem | invariant | must | accepted |
| flow-cicd-requires-merge | 进入数据 CICD 前，gate=develop.merge 必须已经 merged，且 commit 已记录。 | workitem | invariant | must | accepted |
| flow-blocking-gap-stops | 存在未关闭的 blocking gap 时，不得推进到下一阶段。 | workitem | invariant | must | accepted |
| flow-no-self-signoff | 签收人不能是当前交付物提交人；签收只认用户轮次中的明确记录。 | workitem | invariant | must | accepted |
| ledger-revision-immutable | 已记录的 ArtifactRevision 内容不可变；修改必须产生新的 revision。 | deliverable-ledger | invariant | must | accepted |

## 状态机（State Machine）

### 工作项生命周期 · `workitem-lifecycle`

聚合：`workitem` · initialState: `intake` · terminal: `done`

```mermaid
stateDiagram-v2
    state "受理" as s0
    state "需求" as s1
    state "设计" as s2
    state "分析" as s3
    state "需求方案" as s4
    state "技术方案" as s5
    state "开发验证" as s6
    state "数据 CICD" as s7
    state "已完成" as s8
    [*] --> s0
    s0 --> s1 : start-requirement / 已建工作项
    s1 --> s2 : signoff-requirement / gate=requirement approved
    s2 --> s3 : signoff-design / gate=design approved
    s3 --> s4 : approve-analysis / 3a 分析通过
    s4 --> s5 : approve-solution / 3b 需求方案通过
    s5 --> s6 : start-develop / 3c 技术方案已签收
    s6 --> s7 : trigger-pipeline / gate=develop.merge merged 且 commit 已记录
    s7 --> s8 : complete-stage-5 / pipeline 成功且制品包生成
    s7 --> s6 : return-to-development / scan 有 blocking，回流修复
    s8 --> [*]
```

## 领域事件（Domain Event）

| id | 名称 | 聚合 | 说明 | 载荷 |
| --- | --- | --- | --- | --- |
| workitem-created | WorkitemCreated | — | — | — |
| gate-signed | GateSigned | — | — | — |
| stage-advanced | StageAdvanced | — | — | — |
| gap-opened | GapOpened | — | — | — |
| gap-closed | GapClosed | — | — | — |
| deliverable-recorded | DeliverableRecorded | — | — | — |

## 命令（Command）

| id | 名称 | 聚合 | 执行者 | 说明 |
| --- | --- | --- | --- | --- |
| create-workitem | CreateWorkItem | — | — | 创建或恢复一个工作项。 |
| advance-stage | AdvanceStage | — | — | 在 gate 和 gap 都满足时推进阶段。 |
| record-signoff | RecordSignoff | — | — | 记录某个 gate 的签收。 |
| open-gap | OpenGap | — | — | 记录一个缺口。 |
| close-gap | CloseGap | — | — | 关闭缺口并附证据。 |
| record-deliverable | RecordDeliverable | — | — | 记录一个阶段交付物修订。 |

## 领域服务（Domain Service）

| id | 名称 | 说明 | 操作 |
| --- | --- | --- | --- |
| stage-gate-service | 阶段门禁服务 | 计算当前工作项的 gate 状态与下一阶段是否可推进。 | checkGate / nextStage |
| deliverable-ledger-service | 交付物台账服务 | 记录、查询阶段交付物的 ArtifactRevision。 | recordRevision / latestRevision |

## 策略（Policy）

| id | 名称 | 触发事件 | 执行命令 | 条件 | 说明 |
| --- | --- | --- | --- | --- | --- |
| signoff-advances-flow | 签收后推进阶段 | gate-signed | advance-stage | gate 为当前阶段 gate 且无 blocking gap | 签收记录产生后，满足条件即可推进到下一阶段。 |

## 仓储（Repository）

| id | 名称 | 聚合 | 说明 | 方法 |
| --- | --- | --- | --- | --- |
| workitem-repository | WorkItemRepository | workitem | 按 workitemId / 阶段读取和保存工作项。 | findById / save |
| deliverable-ledger-repository | DeliverableLedgerRepository | deliverable-ledger | — | findByWorkitem / append |

## 用例 / 领域故事（Use Case）

- **推进交付工作项** · `advance-workitem` · actor: DataOps Agent
  从当前阶段走到下一阶段并留下签收证据。
  - 读取 workitem 与当前 stage → 核对 gate 与 blocking gap → 生成/签收阶段交付物 → 调用 advance-stage
- **处理阻断缺口** · `handle-blocking-gap` · actor: DataOps Agent
  识别 blocking gap，要求补齐后再推进。
  - 列出 open gap → 标 blocking → 向用户要证据或修复 → 关闭后重跑门禁

---

[返回模型总览](../README.md)
