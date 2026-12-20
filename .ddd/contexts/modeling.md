<!-- 本文件由 dsh-ddd-modeler 从 .ddd/ YAML 生成。请修改 YAML 后重新调用 ddd_render；不要手改本文件。 -->

# 数据建模与设计

> `context: modeling` · 核心域 · active · 数据源：[contexts/modeling.yaml](contexts/modeling.yaml)

把已签收的数据需求落成可开发的数据设计：target、grain、主键、分区、生命周期与证据。

**Owner**：data-architecture

**标签**：dataops、design


## 通用语言（Ubiquitous Language）

| 术语 | 定义 | 别名 | 反例 | 状态 |
| --- | --- | --- | --- | --- |
| 数据设计 | deliverables/design/design.yaml 的结构化内容：target table / grain / primaryKey / partition / lifecycle、sources、fields、join、filter、steps、metrics、schedule、quality、impact、gaps。 | DataDesign | — | accepted |
| 粒度 | 一行数据代表的一次业务事实；说不清 grain 就不能进入开发。 | Grain | — | accepted |
| 数据地图 | 场景 → 主题 → 业务对象 → 逻辑实体 → 物理资产的寻源链路。 | DataMap | — | accepted |
| 血缘 | 字段/表级的上下游依赖关系；与 DataMap 分开标注。 | Lineage | — | accepted |
| 指标口径 | 可复用的指标定义：名称、表达式、粒度、owner 与版本。 | Metric | — | accepted |
| 设计证据 | 支持设计决策的 dataMap、lineage、profile 事实；必须区分来源。 | DesignEvidence | — | accepted |

## 聚合（Aggregate）

### 数据设计 · `data-design`

把已签收的需求定义成可开发、可评审的数据设计。

- **聚合根**：`data-design-entity` · DataDesign
- **不变量**：`design-grain-required` · 每个数据设计必须明确 grain；说不清一行代表什么业务事实，不能进入开发。<br>`design-requirement-approved` · 只有 gate=requirement 签收通过的工作项才允许产出 design 交付物。<br>`design-evidence-separate` · DataMap、血缘、质量证据必须分开标注，不能相互冒充。<br>`design-target-required` · 数据设计必须给出 target table；无目标表不得进入评审。
- **状态机**：`design-lifecycle`
- **命令**：`prepare-design` · PrepareDesign<br>`signoff-design` · SignoffDesign<br>`supersede-design` · SupersedeDesign
- **领域事件**：`design-prepared` · DesignPrepared<br>`design-approved` · DesignApproved<br>`design-superseded` · DesignSuperseded
- **领域服务**：`design-validator` · 设计校验器
- **仓储**：`design-repository`

**实体**：

| id | 名称 | 根 | 标识字段 | 属性 | 说明 |
| --- | --- | --- | --- | --- | --- |
| data-design-entity | DataDesign | ✓ | designId | `workitemId:string!`<br>`targetTable:TableRef!`<br>`grain:Grain!`<br>`primaryKey:string[]`<br>`partition:PartitionSpec`<br>`lifecycle:string`<br>`sources:string[]`<br>`fields:string[]`<br>`join:string`<br>`filter:string`<br>`steps:string[]`<br>`metrics:string[]`<br>`schedule:string`<br>`dataMapPath:string`<br>`gaps:string[]` | — |

**值对象**：

| id | 名称 | 属性 | 说明 |
| --- | --- | --- | --- |
| table-ref-vo | TableRef | `database:string`<br>`schema:string`<br>`table:string!` | — |
| grain-vo | Grain | `subject:string!`<br>`timeDimension:string`<br>`dimensions:string[]` | — |
| partition-spec-vo | PartitionSpec | `field:string!`<br>`granularity:string` | — |

### 指标口径 · `metric-definition`

指标的定义与 owner；一个指标只有一个口径。

- **聚合根**：`metric-entity` · MetricDefinition
- **不变量**：`metric-single-owner` · 一个指标只有一个口径 owner；多个口径并列时必须先让用户确认。
- **命令**：`define-metric` · DefineMetric
- **领域事件**：`metric-defined` · MetricDefined
- **仓储**：`metric-repository`

**实体**：

| id | 名称 | 根 | 标识字段 | 属性 | 说明 |
| --- | --- | --- | --- | --- | --- |
| metric-entity | MetricDefinition | ✓ | metricId | `metricId:string!`<br>`name:string!`<br>`expression:string!`<br>`grain:Grain`<br>`owner:string!`<br>`unit:string`<br>`version:integer` | — |

## 不变量与业务规则（Invariant）

| id | 陈述 | 范围 | 类型 | 级别 | 状态 |
| --- | --- | --- | --- | --- | --- |
| design-grain-required | 每个数据设计必须明确 grain；说不清一行代表什么业务事实，不能进入开发。 | data-design | invariant | must | accepted |
| design-requirement-approved | 只有 gate=requirement 签收通过的工作项才允许产出 design 交付物。 | data-design | invariant | must | accepted |
| design-evidence-separate | DataMap、血缘、质量证据必须分开标注，不能相互冒充。 | data-design | invariant | must | accepted |
| design-target-required | 数据设计必须给出 target table；无目标表不得进入评审。 | data-design | invariant | must | accepted |
| metric-single-owner | 一个指标只有一个口径 owner；多个口径并列时必须先让用户确认。 | metric-definition | invariant | must | accepted |

## 状态机（State Machine）

### 数据设计生命周期 · `design-lifecycle`

聚合：`data-design` · initialState: `draft` · terminal: `approved`、`superseded`

```mermaid
stateDiagram-v2
    state "草稿" as s0
    state "评审中" as s1
    state "已通过" as s2
    state "已替代" as s3
    [*] --> s0
    s0 --> s1 : submit-design
    s1 --> s0 : design-rejected / 退回修改
    s1 --> s2 : signoff-design / BA + SE 签收
    s2 --> s3 : supersede-design
    s2 --> [*]
    s3 --> [*]
```

## 领域事件（Domain Event）

| id | 名称 | 聚合 | 说明 | 载荷 |
| --- | --- | --- | --- | --- |
| design-prepared | DesignPrepared | — | — | — |
| design-approved | DesignApproved | — | — | — |
| design-superseded | DesignSuperseded | — | — | — |
| metric-defined | MetricDefined | — | — | — |

## 命令（Command）

| id | 名称 | 聚合 | 执行者 | 说明 |
| --- | --- | --- | --- | --- |
| prepare-design | PrepareDesign | — | — | 根据已签收需求产出 design 交付物。 |
| signoff-design | SignoffDesign | — | — | 记录 design gate 的签收。 |
| supersede-design | SupersedeDesign | — | — | 以新设计替代已批准的旧设计。 |
| define-metric | DefineMetric | — | — | 定义一个指标口径。 |

## 领域服务（Domain Service）

| id | 名称 | 说明 | 操作 |
| --- | --- | --- | --- |
| design-validator | 设计校验器 | 校验 design payload 的 grain、target 与 DataMap / 血缘 / 质量证据是否完整。 | validateDesign |

## 策略（Policy）

| id | 名称 | 触发事件 | 执行命令 | 条件 | 说明 |
| --- | --- | --- | --- | --- | --- |
| design-review-policy | 设计产物可评审 | design-prepared | signoff-design | grain、target、DataMap/血缘/质量证据齐全 | 准备好的设计进入签收。 |

## 仓储（Repository）

| id | 名称 | 聚合 | 说明 | 方法 |
| --- | --- | --- | --- | --- |
| design-repository | DesignRepository | data-design | — | findByWorkitem / save |
| metric-repository | MetricRepository | metric-definition | — | findByName / save |

## 用例 / 领域故事（Use Case）

- **从需求产出数据设计** · `design-from-requirement` · actor: 数据架构师
  把已签收的需求转成 design.yaml。
  - 读取需求与验收 → 读取 DataMap 寻源、血缘、profile → 产 design.yaml → 评审并签收
- **定义指标口径** · `define-metric` · actor: 数据架构师
  定义并确认指标的唯一口径与 owner。
  - 收集候选口径 → 确认 grain 与 owner → 定义表达式

---

[返回模型总览](../README.md)
