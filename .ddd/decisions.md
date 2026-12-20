<!-- 本文件由 dsh-ddd-modeler 从 .ddd/ YAML 生成。请修改 YAML 后重新调用 ddd_render；不要手改本文件。 -->

# 领域决策记录

| id | 标题 | 状态 | 上下文 | 日期 | 决策 |
| --- | --- | --- | --- | --- | --- |
| adr-stage-6-out-of-scope | 本版不实现 Stage 6 | accepted | delivery-flow | 2026-12-19 | Stage 6（复盘）不在本版范围，不展示复盘页面。 |
| adr-evidence-separate | DataMap、血缘、质量证据分开标注 | accepted | modeling | 2026-12-19 | 三者不能互相冒充：DataMap、独立血缘、质量 profile 都要分开写来源和证据。 |
| adr-no-auto-merge | 合入与回滚在 DataOps 之外 | accepted | development | 2026-12-19 | DataOps 不执行 merge 或回滚；外部 Committer 合入后只记录 review 与 commit。 |
| adr-cicd-boundary | Stage 5 pass 的边界 | accepted | data-cicd | 2026-12-19 | Stage 5 pass 只以 pipeline 成功 + 制品包生成为界；外部环境状态不是门禁。 |
| adr-no-dsh-approval | 数据 CICD 不使用 DSH 原生 approval | accepted | data-cicd | 2026-12-19 | 外部发布审批归公司发布平台，DataOps 只记录 ID 与状态，不使用 DSH 原生 approval。 |
| adr-official-artifact | 只有数据 CICD 生成的制品是官方制品 | accepted | data-cicd | 2026-12-19 | Stage 4 开发产物不得冒充 Stage 5 官方制品；官方制品只由数据 CICD 生成。 |
| adr-no-rollback | DataOps 不执行回滚 | accepted | data-cicd | 2026-12-19 | DataOps 不执行回滚；回滚由外部发布平台负责，只在发布前确认回滚可用。 |
| adr-triage-first | 排障先止血、再根因 | accepted | runtime-quality | 2026-12-19 | 数据事故先止血再根因；事故交付物为 incident，排障后回流工作项。 |

返回 [模型总览](README.md)
