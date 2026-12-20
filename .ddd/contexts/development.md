<!-- 本文件由 dsh-ddd-modeler 从 .ddd/ YAML 生成。请修改 YAML 后重新调用 ddd_render；不要手改本文件。 -->

# 开发验证

> `context: development` · 支撑域 · active · 数据源：[contexts/development.yaml](contexts/development.yaml)

开发多产物（sql / etl / schedule / api / ops / tests）并记录 build、scan、deploy、test 的验证尝试与合入门禁。

**Owner**：data-engineering

**标签**：dataops、stage-4


## 通用语言（Ubiquitous Language）

| 术语 | 定义 | 别名 | 反例 | 状态 |
| --- | --- | --- | --- | --- |
| 开发包 | develop.yaml 是清单 + 验证摘要；实际产物是 sql / etl / schedule / api / ops / tests 多产物。 | develop | — | accepted |
| 验证尝试 | build / scan / deploy / test 的一次 attempt：status、error、action、evidence。 | attempt | — | accepted |
| 禁止变更项 | mustNotChange：本次开发不得触碰的表、字段或口径。 | mustNotChange | — | accepted |
| SE 评审 | gate=develop.code_review，由 SE 给出 approved / rejected。 | Code review | — | accepted |
| Committer 合入 | gate=develop.merge 的合入记录：由 Committer 完成并记录 merged 与 commit。 | merge gate | — | accepted |
| 回滚方案 | 回滚到变更前状态的操作方案；进入数据 CICD 前必须可用。 | — | — | accepted |
| 阻断扫描问题 | scan 的 blocking 级别问题；存在则必须回流修复。 | — | — | accepted |

## 聚合（Aggregate）

### 开发验证包 · `development-package`

一次开发验证的产物集合、验证尝试与合入门禁（Stage 4）。

- **聚合根**：`development-package-entity` · DevelopmentPackage
- **不变量**：`dev-build-pass` · 进入 SE 评审前，最近一次 build attempt 必须通过。<br>`dev-scan-no-blocking` · scan 不得存在 blocking；有 blocking 必须回流修复。<br>`dev-test-evidence` · test 必须有 automated 或 manual 记录；没有自动化不得伪装通过。<br>`dev-mustnotchange` · mustNotChange 列出的对象不得被本次开发修改。<br>`dev-merge-requires-review` · 只有 SE 评审 approved 且 Committer 记录 merged 后，工作项才能进入数据 CICD。<br>`dev-rollback-required` · 进入数据 CICD 前必须有可用的回滚方案。<br>`dev-attempt-evidence` · 每次 attempt 必须记录 status、error、action、evidence。
- **状态机**：`development-lifecycle`
- **命令**：`create-development-package` · CreateDevelopmentPackage<br>`record-validation-attempt` · RecordValidationAttempt<br>`submit-se-review` · SubmitSeReview<br>`record-merge` · RecordMerge
- **领域事件**：`development-package-created` · DevelopmentPackageCreated<br>`validation-attempt-recorded` · ValidationAttemptRecorded<br>`se-review-approved` · SeReviewApproved<br>`se-review-rejected` · SeReviewRejected<br>`committer-merge-recorded` · CommitterMergeRecorded
- **领域服务**：`development-artifact-checker` · 开发产物检查器
- **仓储**：`development-package-repository`

**实体**：

| id | 名称 | 根 | 标识字段 | 属性 | 说明 |
| --- | --- | --- | --- | --- | --- |
| development-package-entity | DevelopmentPackage | ✓ | packageId | `packageId:string!`<br>`workitemId:string!`<br>`target:string`<br>`branch:string`<br>`status:string`<br>`loop:integer`<br>`artifacts:ArtifactEntry[]`<br>`validation:ValidationAttempt[]`<br>`review:ReviewRecord[]`<br>`merge:CommitRecord`<br>`mustNotChange:string[]`<br>`rollback:string`<br>`gaps:string[]` | — |
| validation-attempt-entity | ValidationAttempt | — | attemptId | `attemptId:string!`<br>`kind:string` — build / scan / deploy / test<br>`status:string`<br>`error:string`<br>`action:string`<br>`evidence:string` | — |
| review-record-entity | ReviewRecord | — | gate, reviewer | `gate:string` — develop.code_review / develop.merge<br>`role:string` — SE / Committer<br>`status:string`<br>`reviewer:string` | — |
| commit-record-entity | CommitRecord | — | commit | `commit:string!`<br>`branch:string`<br>`reviewer:string` | — |

**值对象**：

| id | 名称 | 属性 | 说明 |
| --- | --- | --- | --- |
| commit-ref-vo | CommitRef | `repository:string`<br>`branch:string`<br>`commit:string!` | — |
| artifact-entry-vo | ArtifactEntry | `kind:string` — sql / etl / schedule / api / ops / tests<br>`path:string!`<br>`digest:string` | — |

## 不变量与业务规则（Invariant）

| id | 陈述 | 范围 | 类型 | 级别 | 状态 |
| --- | --- | --- | --- | --- | --- |
| dev-build-pass | 进入 SE 评审前，最近一次 build attempt 必须通过。 | development-package | invariant | must | accepted |
| dev-scan-no-blocking | scan 不得存在 blocking；有 blocking 必须回流修复。 | development-package | invariant | must | accepted |
| dev-test-evidence | test 必须有 automated 或 manual 记录；没有自动化不得伪装通过。 | development-package | invariant | must | accepted |
| dev-mustnotchange | mustNotChange 列出的对象不得被本次开发修改。 | development-package | invariant | must | accepted |
| dev-merge-requires-review | 只有 SE 评审 approved 且 Committer 记录 merged 后，工作项才能进入数据 CICD。 | development-package | invariant | must | accepted |
| dev-rollback-required | 进入数据 CICD 前必须有可用的回滚方案。 | development-package | invariant | must | accepted |
| dev-attempt-evidence | 每次 attempt 必须记录 status、error、action、evidence。 | development-package | invariant | must | accepted |

## 状态机（State Machine）

### 开发验证生命周期 · `development-lifecycle`

聚合：`development-package` · initialState: `pending` · terminal: `merged`

```mermaid
stateDiagram-v2
    state "待开发" as s0
    state "验证中" as s1
    state "SE 评审中" as s2
    state "已合入" as s3
    state "待修复" as s4
    [*] --> s0
    s0 --> s1 : record-validation-attempt
    s1 --> s2 : submit-se-review / build 通过、scan 无 blocking、test 有记录
    s1 --> s4 : validation-failed / 任一 validation 失败
    s4 --> s1 : record-validation-attempt
    s2 --> s3 : record-merge / SE 评审 approved、Committer 合入 merged
    s2 --> s4 : se-review-rejected
    s3 --> [*]
```

## 领域事件（Domain Event）

| id | 名称 | 聚合 | 说明 | 载荷 |
| --- | --- | --- | --- | --- |
| development-package-created | DevelopmentPackageCreated | — | — | — |
| validation-attempt-recorded | ValidationAttemptRecorded | — | — | — |
| se-review-approved | SeReviewApproved | — | — | — |
| se-review-rejected | SeReviewRejected | — | — | — |
| committer-merge-recorded | CommitterMergeRecorded | — | — | — |

## 命令（Command）

| id | 名称 | 聚合 | 执行者 | 说明 |
| --- | --- | --- | --- | --- |
| create-development-package | CreateDevelopmentPackage | — | — | 创建一次开发验证的产物包。 |
| record-validation-attempt | RecordValidationAttempt | — | — | 记录 build / scan / deploy / test 的一次 attempt。 |
| submit-se-review | SubmitSeReview | — | — | 提交 SE 评审。 |
| record-merge | RecordMerge | — | — | 记录 Committer 的合入与 commit。 |

## 领域服务（Domain Service）

| id | 名称 | 说明 | 操作 |
| --- | --- | --- | --- |
| development-artifact-checker | 开发产物检查器 | 检查多产物清单、mustNotChange 与 validation attempt。 | checkArtifacts |

## 策略（Policy）

| id | 名称 | 触发事件 | 执行命令 | 条件 | 说明 |
| --- | --- | --- | --- | --- | --- |
| validation-to-review | 验证通过后发起评审 | validation-attempt-recorded | submit-se-review | build 通过、scan 无 blocking、test 有记录 | 满足这些条件才可进入 SE 评审。 |

## 仓储（Repository）

| id | 名称 | 聚合 | 说明 | 方法 |
| --- | --- | --- | --- | --- |
| development-package-repository | DevelopmentPackageRepository | development-package | — | findByWorkitem / save |

## 用例 / 领域故事（Use Case）

- **开发并验证数据交付物** · `develop-and-verify` · actor: 数据开发工程师
  生成多产物并完成 Stage 4 的验证与合入。
  - 读 design / tech-plan → 生成 sql / etl / schedule / api / ops / tests → 记录 build / scan / deploy / test attempts → SE 评审 → Committer 合入
- **修复 scan blocking** · `fix-scan-blocking` · actor: 数据开发工程师
  scan 有 blocking 时回流修复。
  - 读取 scan 报告 → 修 SQL / ETL → 重跑 build 与 scan

---

[返回模型总览](../README.md)
