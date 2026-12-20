<!-- 本文件由 dsh-ddd-modeler 从 .ddd/ YAML 生成。请修改 YAML 后重新调用 ddd_render；不要手改本文件。 -->

# 调度运行与数据质量

> `context: runtime-quality` · 支撑域 · active · 数据源：[contexts/runtime-quality.yaml](contexts/runtime-quality.yaml)

运行态：调度触发数据运行实例、质量规则与数据事故；失败事件回流成新的工作项。

**Owner**：data-platform

**标签**：dataops、runtime


## 通用语言（Ubiquitous Language）

| 术语 | 定义 | 别名 | 反例 | 状态 |
| --- | --- | --- | --- | --- |
| 数据运行实例 | 一次调度触发的数据任务运行；有状态与失败证据。 | DataRun | — | accepted |
| 质量规则 | 对数据集 / 字段的断言与阈值，必须有 owner。 | QualityRule | — | accepted |
| 数据事故 | 数据错误、延迟或质量告警形成的事件；触发排障旁路。 | DataIncident | — | accepted |
| 排障旁路 | read_logs → pipeline-debug → incident；先止血再根因。 | — | — | accepted |
| SLA | 交付或运行时间的承诺；违反 SLA 是事故严重度输入。 | — | — | accepted |

## 聚合（Aggregate）

### 数据运行实例 · `data-run`

调度触发的一次运行；失败可开事故并回流交付流程。

- **聚合根**：`data-run-entity` · DataRun
- **不变量**：`run-failed-has-error` · failed 的 DataRun 必须有 error 与日志证据。<br>`run-terminal-immutable` · DataRun 一旦到达 succeeded / failed，状态和结果不可修改，只能新建一次运行。
- **状态机**：`data-run-lifecycle`
- **命令**：`start-data-run` · StartDataRun<br>`record-run-result` · RecordRunResult
- **领域事件**：`data-run-started` · DataRunStarted<br>`data-run-succeeded` · DataRunSucceeded<br>`data-run-failed` · DataRunFailed
- **领域服务**：`incident-triage` · 数据事故排障服务
- **仓储**：`data-run-repository`

**实体**：

| id | 名称 | 根 | 标识字段 | 属性 | 说明 |
| --- | --- | --- | --- | --- | --- |
| data-run-entity | DataRun | ✓ | runId | `runId:string!`<br>`dataset:string!`<br>`scheduledAt:string`<br>`status:string`<br>`error:string`<br>`incidentId:string` | — |
| data-incident-entity | DataIncident | — | incidentId | `incidentId:string!`<br>`runId:string!`<br>`severity:string`<br>`status:string`<br>`summary:string`<br>`evidence:string` | — |

### 质量规则 · `quality-rule`

对数据集/字段的断言与阈值。

- **聚合根**：`quality-rule-entity` · QualityRule
- **不变量**：`quality-rule-owner-required` · 质量规则必须有 owner。<br>`quality-rule-threshold-required` · 质量规则必须给出可判定的阈值与比较算子。
- **命令**：`define-quality-rule` · DefineQualityRule
- **领域事件**：`quality-rule-defined` · QualityRuleDefined
- **仓储**：`quality-rule-repository`

**实体**：

| id | 名称 | 根 | 标识字段 | 属性 | 说明 |
| --- | --- | --- | --- | --- | --- |
| quality-rule-entity | QualityRule | ✓ | ruleId | `ruleId:string!`<br>`dataset:string`<br>`field:string`<br>`expectation:string`<br>`threshold:QualityThreshold`<br>`owner:string`<br>`severity:string` | — |

**值对象**：

| id | 名称 | 属性 | 说明 |
| --- | --- | --- | --- |
| quality-threshold-vo | QualityThreshold | `operator:string!`<br>`value:number!` | — |

## 不变量与业务规则（Invariant）

| id | 陈述 | 范围 | 类型 | 级别 | 状态 |
| --- | --- | --- | --- | --- | --- |
| run-failed-has-error | failed 的 DataRun 必须有 error 与日志证据。 | data-run | invariant | must | accepted |
| run-terminal-immutable | DataRun 一旦到达 succeeded / failed，状态和结果不可修改，只能新建一次运行。 | data-run | invariant | must | accepted |
| quality-rule-owner-required | 质量规则必须有 owner。 | quality-rule | invariant | must | accepted |
| quality-rule-threshold-required | 质量规则必须给出可判定的阈值与比较算子。 | quality-rule | invariant | must | accepted |
| incident-requires-evidence | DataIncident 必须引用 run 与至少一条证据。 | data-run | invariant | must | accepted |

## 状态机（State Machine）

### 数据运行生命周期 · `data-run-lifecycle`

聚合：`data-run` · initialState: `pending` · terminal: `succeeded`、`failed`

```mermaid
stateDiagram-v2
    state "待运行" as s0
    state "运行中" as s1
    state "成功" as s2
    state "失败" as s3
    [*] --> s0
    s0 --> s1 : start-data-run
    s1 --> s2 : record-run-result / 运行成功
    s1 --> s3 : record-run-result / 运行失败
    s2 --> [*]
    s3 --> [*]
```

## 领域事件（Domain Event）

| id | 名称 | 聚合 | 说明 | 载荷 |
| --- | --- | --- | --- | --- |
| data-run-started | DataRunStarted | — | — | — |
| data-run-succeeded | DataRunSucceeded | — | — | — |
| data-run-failed | DataRunFailed | — | — | — |
| quality-rule-defined | QualityRuleDefined | — | — | — |
| incident-opened | IncidentOpened | — | — | — |

## 命令（Command）

| id | 名称 | 聚合 | 执行者 | 说明 |
| --- | --- | --- | --- | --- |
| start-data-run | StartDataRun | — | — | 开始一次数据运行。 |
| record-run-result | RecordRunResult | — | — | 记录运行结果。 |
| define-quality-rule | DefineQualityRule | — | — | 定义一条质量规则。 |
| open-incident | OpenIncident | — | — | 因运行失败或质量告警打开数据事故。 |

## 领域服务（Domain Service）

| id | 名称 | 说明 | 操作 |
| --- | --- | --- | --- |
| incident-triage | 数据事故排障服务 | read_logs → pipeline-debug → incident；先止血再根因。 | triage |

## 策略（Policy）

| id | 名称 | 触发事件 | 执行命令 | 条件 | 说明 |
| --- | --- | --- | --- | --- | --- |
| failed-run-opens-incident | 运行失败打开事故 | data-run-failed | open-incident | 存在 SLA 违背或质量规则失败 | 失败运行会触发数据事故排障。 |

## 仓储（Repository）

| id | 名称 | 聚合 | 说明 | 方法 |
| --- | --- | --- | --- | --- |
| data-run-repository | DataRunRepository | data-run | — | findByRunId / save |
| quality-rule-repository | QualityRuleRepository | quality-rule | — | findByDataset / save |

## 用例 / 领域故事（Use Case）

- **排查失败的数据运行** · `debug-failed-run` · actor: DataOps Agent
  失败运行的排障旁路。
  - read_logs 读取日志 → pipeline-debug 定位根因 → 先止血 → 产出 incident 交付物 → 回流 workitem

---

[返回模型总览](../README.md)
