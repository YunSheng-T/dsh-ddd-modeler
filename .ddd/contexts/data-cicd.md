<!-- 本文件由 dsh-ddd-modeler 从 .ddd/ YAML 生成。请修改 YAML 后重新调用 ddd_render；不要手改本文件。 -->

# 数据 CI/CD

> `context: data-cicd` · 核心域 · active · 数据源：[contexts/data-cicd.yaml](contexts/data-cicd.yaml)

Stage 5：对已合入的 Stage 4 交付物执行一次 build / scan / test / package，产出可追溯的制品包、manifest 与 checksums；外部环境状态只读，不是门禁。

**Owner**：release-engineering

**标签**：dataops、stage-5、cicd


## 通用语言（Ubiquitous Language）

| 术语 | 定义 | 别名 | 反例 | 状态 |
| --- | --- | --- | --- | --- |
| 数据 CICD | Stage 5：对已合入 Stage 4 的交付物，一次执行 build / scan / test / package 的流水线，并产出可追溯制品。 | Data CI/CD | — | accepted |
| 流水线运行 | 一次数据 CICD 的完整运行记录，包含 build / scan / test / package 四个 step 和最终状态。 | PipelineRun | — | accepted |
| 制品包 | 从本次 pipeline run 生成的 tar.gz，包含 manifest.json 与 checksums.txt；文件名形如 dataops-<target>-<version>.tar.gz。 | ArtifactBundle | — | accepted |
| 清单 | manifest.json：描述制品文件列表、来源、commit 与 runId。 | — | — | accepted |
| 校验和 | checksums.txt 中的摘要，用于校验制品与 manifest 完整性。 | — | — | accepted |
| Stage 5 通过 | 数据 CICD 阶段通过：pipeline 成功 + 制品包已生成；外部环境状态不是门禁。 | — | — | accepted |
| 外部环境状态 | 外部发布平台 dev→sit→uat→beta→gamma 的只读状态快照。 | — | — | accepted |
| 外部审批 | 公司发布平台的审批 ID 与状态；DataOps 只记录，不伪造，也不使用 DSH 原生 approval。 | — | — | accepted |
| 流水线步骤 | build / scan / test / package 四步之一：有状态、尝试次数和日志。 | — | — | accepted |
| 阻断问题 | scan 或测试中必须修复的问题；存在时不得产出 Stage 5 pass。 | — | — | accepted |

## 聚合（Aggregate）

### 流水线运行 · `pipeline-run`

一次数据 CICD 的执行实例，是 Stage 5 的事实来源。

- **聚合根**：`pipeline-run-entity` · PipelineRun
- **不变量**：`cicd-needs-merged` · 触发数据 CICD 前必须已确认 Stage 4 已合入，并记录 commit；未合入不能触发。<br>`cicd-blocking-scan` · scan 有 blocking 时不得生成 Stage 5 官方制品，Stage 5 不得 pass。<br>`cicd-stage5-boundary` · Stage 5 pass 以 pipeline 成功 + 制品包生成为界；外部环境状态不是 DataOps 门禁。<br>`cicd-provenance` · pipeline run、commit、manifest、checksums 和 digest 必须能互相追溯。<br>`cicd-no-fake-approval` · 外部审批 ID / 状态只记录，不伪造审批。<br>`cicd-no-rollback` · DataOps 不执行回滚；回滚由外部发布平台负责。<br>`cicd-pipeline-four-steps` · 一次成功的 PipelineRun 必须完成 build、scan、test、package 四个 step；任一步失败则整个 run 失败。
- **状态机**：`pipeline-run-lifecycle`
- **命令**：`trigger-pipeline` · TriggerPipeline<br>`complete-stage-5` · CompleteStage5<br>`record-external-approval` · RecordExternalApproval<br>`observe-deployment-status` · ObserveDeploymentStatus<br>`return-to-development` · ReturnToDevelopment
- **领域事件**：`pipeline-run-started` · PipelineRunStarted<br>`pipeline-run-succeeded` · PipelineRunSucceeded<br>`pipeline-run-failed` · PipelineRunFailed<br>`deployment-status-observed` · DeploymentStatusObserved<br>`external-approval-recorded` · ExternalApprovalRecorded
- **领域服务**：`pipeline-orchestrator` · 数据 CICD 编排器
- **仓储**：`pipeline-run-repository`

**实体**：

| id | 名称 | 根 | 标识字段 | 属性 | 说明 |
| --- | --- | --- | --- | --- | --- |
| pipeline-run-entity | PipelineRun | ✓ | runId | `runId:string!`<br>`workitemId:string!`<br>`target:string!`<br>`version:string`<br>`commit:string!`<br>`status:string`<br>`startedAt:string`<br>`finishedAt:string`<br>`pipelineVersion:string` | — |
| pipeline-step-entity | PipelineStep | — | stepId | `stepId:string!`<br>`kind:string` — build / scan / test / package<br>`status:string`<br>`attempt:integer`<br>`error:string`<br>`logPath:string` | — |
| external-approval-entity | ExternalApproval | — | approvalId | `approvalId:string!`<br>`status:string`<br>`observedAt:string`<br>`source:string` | — |

**值对象**：

| id | 名称 | 属性 | 说明 |
| --- | --- | --- | --- |
| cicd-commit-ref-vo | CommitRef | `repository:string`<br>`branch:string`<br>`commit:string!` | — |

### 制品包 · `artifact-bundle`

数据 CICD 的官方交付对象：tar.gz + manifest.json + checksums.txt v2.4 增加 digest 复核规则。

- **聚合根**：`artifact-bundle-entity` · ArtifactBundle
- **不变量**：`cicd-artifact-complete` · 制品包必须同时包含 manifest.json 与 checksums.txt，manifest 与 checksum 完整。<br>`cicd-no-dev-artifact` · 不得把 Stage 4 开发产物冒充 Stage 5 官方制品；官方制品只能由数据 CICD 生成。<br>`cicd-digest-recheck` · manifest 中的 digest 必须与制品包实际计算值一致。
- **命令**：`package-artifact` · PackageArtifact
- **领域事件**：`artifact-packaged` · ArtifactPackaged
- **领域服务**：`artifact-packager` · 制品打包器<br>`checksum-service` · 校验和服务
- **仓储**：`artifact-repository`

**实体**：

| id | 名称 | 根 | 标识字段 | 属性 | 说明 |
| --- | --- | --- | --- | --- | --- |
| artifact-bundle-entity | ArtifactBundle | ✓ | artifactId | `artifactId:string!`<br>`name:string` — dataops-<target>-<version>.tar.gz<br>`target:string`<br>`version:string`<br>`digest:Digest`<br>`manifestPath:string`<br>`checksumsPath:string`<br>`createdAt:string` | — |

**值对象**：

| id | 名称 | 属性 | 说明 |
| --- | --- | --- | --- |
| digest-vo | Digest | `algorithm:string`<br>`value:string!` | — |
| artifact-ref-vo | ArtifactRef | `name:string`<br>`path:string`<br>`digest:string` | — |

## 不变量与业务规则（Invariant）

| id | 陈述 | 范围 | 类型 | 级别 | 状态 |
| --- | --- | --- | --- | --- | --- |
| cicd-needs-merged | 触发数据 CICD 前必须已确认 Stage 4 已合入，并记录 commit；未合入不能触发。 | pipeline-run | invariant | must | accepted |
| cicd-blocking-scan | scan 有 blocking 时不得生成 Stage 5 官方制品，Stage 5 不得 pass。 | pipeline-run | invariant | must | accepted |
| cicd-stage5-boundary | Stage 5 pass 以 pipeline 成功 + 制品包生成为界；外部环境状态不是 DataOps 门禁。 | pipeline-run | invariant | must | accepted |
| cicd-provenance | pipeline run、commit、manifest、checksums 和 digest 必须能互相追溯。 | pipeline-run | invariant | must | accepted |
| cicd-no-fake-approval | 外部审批 ID / 状态只记录，不伪造审批。 | pipeline-run | invariant | must | accepted |
| cicd-no-rollback | DataOps 不执行回滚；回滚由外部发布平台负责。 | pipeline-run | invariant | must | accepted |
| cicd-pipeline-four-steps | 一次成功的 PipelineRun 必须完成 build、scan、test、package 四个 step；任一步失败则整个 run 失败。 | pipeline-run | invariant | must | accepted |
| cicd-artifact-complete | 制品包必须同时包含 manifest.json 与 checksums.txt，manifest 与 checksum 完整。 | artifact-bundle | invariant | must | accepted |
| cicd-no-dev-artifact | 不得把 Stage 4 开发产物冒充 Stage 5 官方制品；官方制品只能由数据 CICD 生成。 | artifact-bundle | invariant | must | accepted |
| cicd-digest-recheck | manifest 中的 digest 必须与制品包实际计算值一致。 | artifact-bundle | invariant | must | proposed |

## 状态机（State Machine）

### 数据 CICD 流水线生命周期 · `pipeline-run-lifecycle`

聚合：`pipeline-run` · initialState: `created` · terminal: `succeeded`、`failed`、`blocked`

```mermaid
stateDiagram-v2
    state "已创建" as s0
    state "构建中" as s1
    state "扫描中" as s2
    state "测试中" as s3
    state "打包中" as s4
    state "成功" as s5
    state "失败" as s6
    state "阻断" as s7
    [*] --> s0
    s0 --> s1 : start-build / Stage 4 已合入
    s1 --> s2 : build-pass / build 成功
    s1 --> s6 : build-fail
    s2 --> s3 : scan-pass / scan 无 blocking
    s2 --> s7 : scan-blocking / 存在 blocking finding
    s3 --> s4 : test-pass / 存在 automated 或 manual 测试记录
    s3 --> s6 : test-fail
    s4 --> s5 : artifact-packaged / manifest 与 checksums 完整
    s4 --> s6 : package-fail
    s5 --> [*]
    s6 --> [*]
    s7 --> [*]
```

## 领域事件（Domain Event）

| id | 名称 | 聚合 | 说明 | 载荷 |
| --- | --- | --- | --- | --- |
| pipeline-run-started | PipelineRunStarted | — | — | — |
| pipeline-run-succeeded | PipelineRunSucceeded | — | — | — |
| pipeline-run-failed | PipelineRunFailed | — | — | — |
| artifact-packaged | ArtifactPackaged | — | — | — |
| deployment-status-observed | DeploymentStatusObserved | — | — | — |
| external-approval-recorded | ExternalApprovalRecorded | — | — | — |

## 命令（Command）

| id | 名称 | 聚合 | 执行者 | 说明 |
| --- | --- | --- | --- | --- |
| trigger-pipeline | TriggerPipeline | — | — | 触发一次数据 CICD（Stage 5）。 |
| package-artifact | PackageArtifact | — | — | 打制品包，生成 manifest.json 与 checksums.txt。 |
| complete-stage-5 | CompleteStage5 | — | — | 记录 Stage 5 通过。 |
| record-external-approval | RecordExternalApproval | — | — | 只记录外部审批 ID 与状态，不伪造审批。 |
| observe-deployment-status | ObserveDeploymentStatus | — | — | 只读获取外部环境状态并记录快照。 |
| return-to-development | ReturnToDevelopment | — | — | scan blocking 时回流 Stage 4 修复。 |

## 领域服务（Domain Service）

| id | 名称 | 说明 | 操作 |
| --- | --- | --- | --- |
| pipeline-orchestrator | 数据 CICD 编排器 | 一次运行中依次执行 build → scan → test → package，并记录每一步。 | orchestrate |
| checksum-service | 校验和服务 | 计算与验证制品 digest 和 checksums.txt。 | digest / verify |
| artifact-packager | 制品打包器 | 把制品文件、manifest.json、checksums.txt 打成一个 tar.gz。 | package / manifest / checksums |

## 策略（Policy）

| id | 名称 | 触发事件 | 执行命令 | 条件 | 说明 |
| --- | --- | --- | --- | --- | --- |
| cicd-success-completes-stage5 | pipeline 成功完成 Stage 5 | pipeline-run-succeeded | complete-stage-5 | pipeline 成功且制品包已生成 | Stage 5 的通过边界。 |
| cicd-blocking-return | blocking scan 回流开发 | pipeline-run-failed | return-to-development | 失败由 scan blocking 引起 | scan blocking 不能进入制品阶段，必须回流 Stage 4。 |

## 仓储（Repository）

| id | 名称 | 聚合 | 说明 | 方法 |
| --- | --- | --- | --- | --- |
| pipeline-run-repository | PipelineRunRepository | pipeline-run | — | findByRunId / save |
| artifact-repository | ArtifactRepository | artifact-bundle | — | findByDigest / save |

## 用例 / 领域故事（Use Case）

- **执行一次数据 CICD** · `run-data-cicd` · actor: DataOps Agent
  Stage 5 的端到端执行：确认合入、触发一次 pipeline、查看制品并读取环境状态。
  - 确认 Stage 4 已合入 → 触发 dataops_cicd_pipeline 一次跑 build/scan/test/package → 展示 pipeline run、制品包、digest、manifest/checksum、日志 → 读取外部环境状态（只读）
- **处理数据 CICD 的 blocking scan** · `handle-blocking-scan` · actor: DataOps Agent
  blocking scan 回流 Stage 4。
  - 记录 pipeline 失败 → 查看 scan blocking → 回流 Stage 4 修复 → 重新触发 pipeline
- **读取外部环境状态** · `observe-external-deployment` · actor: DataOps Agent
  只读展示 dev→sit→uat→beta→gamma 状态。
  - 读取外部发布平台状态 → 记录快照 → 不对状态做门禁判断

## 读模型（Read Model）

| id | 名称 | 说明 |
| --- | --- | --- |
| deployment-status-readmodel | 外部环境部署状态 | 只读快照：dev → sit → uat → beta → gamma 的部署状态。只用于展示，不是 DataOps 门禁。 |

---

[返回模型总览](../README.md)
