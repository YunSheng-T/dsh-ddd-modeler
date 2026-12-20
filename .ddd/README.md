<!-- 本文件由 dsh-ddd-modeler 从 .ddd/ YAML 生成。请修改 YAML 后重新调用 ddd_render；不要手改本文件。 -->

# DataOps 数据研发平台

DataOps 从数据需求到数据 CI/CD 的领域模型示例：交付流程、数据建模、开发验证、数据 CI/CD 与运行质量。

> 单一事实来源：这个目录下的 YAML。Markdown 是 ddd_render 的生成物。

## 模型概览

| 项目 | 数量 |
| --- | --- |
| 限界上下文 | 5 |
| 上下文关系 | 6 |
| 通用语言术语 | 34 |
| 聚合 | 9 |
| 实体 | 18 |
| 值对象 | 13 |
| 领域事件 | 26 |
| 命令 | 24 |
| 领域服务 | 8 |
| 策略 | 6 |
| 仓储 | 9 |
| 工厂 | 0 |
| 不变量 | 33 |
| 状态机 | 5 |
| 用例 | 10 |
| 读模型 | 1 |

## 上下文地图

```mermaid
flowchart LR
    c0["数据交付流程<br/>核心域"]
    c1["数据建模与设计<br/>核心域"]
    c2["开发验证<br/>支撑域"]
    c3["数据 CI/CD<br/>核心域"]
    c4["调度运行与数据质量<br/>支撑域"]
    c0 -->|customer-supplier| c1
    c1 -->|customer-supplier| c2
    c2 -->|customer-supplier| c3
    c0 -->|partnership| c3
    c3 -->|published-language| c4
    c4 -->|customer-supplier| c0
```

| 关系 | from | to | 模式 | 说明 |
| --- | --- | --- | --- | --- |
| rel-flow-modeling | delivery-flow | modeling | 客户-供应商（Customer/Supplier） | delivery-flow 需求签收后，把需求与验收交给 modeling；modeling 返回 design 签收作为阶段产物。 |
| rel-modeling-development | modeling | development | 客户-供应商（Customer/Supplier） | design / tech-plan 是开发验证的输入；开发只按已签收的设计实现。 |
| rel-development-cicd | development | data-cicd | 客户-供应商（Customer/Supplier） | 只有已合入的 develop 交付物与 commit 才能进入数据 CICD；CICD 不消费未合入产物。 |
| rel-flow-cicd | delivery-flow | data-cicd | 合作（Partnership） | 共同约定 develop.merge gate 与 Stage 5 的完成边界；data-cicd 把 pipeline 结果写回工作项。 |
| rel-cicd-runtime | data-cicd | runtime-quality | 发布语言（Published Language） | data-cicd 以标准 release manifest / artifact digest 作为发布语言，runtime-quality 读取运行态结果。 |
| rel-runtime-flow | runtime-quality | delivery-flow | 客户-供应商（Customer/Supplier） | 数据事故与质量告警回流为新工作项或修复需求，重新进入交付流程。 |

## 限界上下文

| 上下文 | id | 子域类型 | 状态 | 聚合 | 术语 |
| --- | --- | --- | --- | --- | --- |
| [数据交付流程](contexts/delivery-flow.md) | delivery-flow | 核心域 | active | 2 | 6 |
| [数据建模与设计](contexts/modeling.md) | modeling | 核心域 | active | 2 | 6 |
| [开发验证](contexts/development.md) | development | 支撑域 | active | 1 | 7 |
| [数据 CI/CD](contexts/data-cicd.md) | data-cicd | 核心域 | active | 2 | 10 |
| [调度运行与数据质量](contexts/runtime-quality.md) | runtime-quality | 支撑域 | active | 2 | 5 |

## 关键决策

| id | 决策 | 上下文 | 状态 | 日期 |
| --- | --- | --- | --- | --- |
| adr-stage-6-out-of-scope | 本版不实现 Stage 6 | delivery-flow | accepted | 2026-12-19 |
| adr-evidence-separate | DataMap、血缘、质量证据分开标注 | modeling | accepted | 2026-12-19 |
| adr-no-auto-merge | 合入与回滚在 DataOps 之外 | development | accepted | 2026-12-19 |
| adr-cicd-boundary | Stage 5 pass 的边界 | data-cicd | accepted | 2026-12-19 |
| adr-no-dsh-approval | 数据 CICD 不使用 DSH 原生 approval | data-cicd | accepted | 2026-12-19 |
| adr-official-artifact | 只有数据 CICD 生成的制品是官方制品 | data-cicd | accepted | 2026-12-19 |
| adr-no-rollback | DataOps 不执行回滚 | data-cicd | accepted | 2026-12-19 |
| adr-triage-first | 排障先止血、再根因 | runtime-quality | accepted | 2026-12-19 |

## 维护

- 用 Agent 工具 `ddd_query` / `ddd_upsert` / `ddd_delete` / `ddd_validate` / `ddd_scan` 维护模型。
- `ddd_scan` 从源码中抽取候选符号和证据，不联网、不执行源码。
- 修改模型后调用 `ddd_validate`，再调用 `ddd_render` 刷新本页。
- 每条重要结论请附 `evidence`（`{path, symbol?, line?, note?}` 或字符串路径）。
