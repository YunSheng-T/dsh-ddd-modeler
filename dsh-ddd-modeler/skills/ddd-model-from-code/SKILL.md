---
name: ddd-model-from-code
description: Use when the user wants to bootstrap, reconstruct, or fill in a DDD domain model from an existing code repository — bounded contexts, ubiquitous language, aggregates, invariants, state machines, commands, domain events, policies and their evidence — especially when .ddd is missing or incomplete.
---

# 从现有代码仓建立 DDD 领域模型

## 适用场景

- 用户说「基于这个代码仓建立 / 还原 / 补齐领域模型」或「把旧模型恢复出来」。
- 仓库里还没有 `.ddd/`，或者只有一部分上下文、术语、聚合。
- 用户想用代码证据复核已有 DDD 模型。

这不是生成完整文档的任务。目标是用 `ddd_*` 工具把可信的模型条目写进 `.ddd/`，其余留给人工确认。

## 硬性要求

- 开始前先调 `ddd_status`。已有模型时先 `ddd_query` 看现状，保留已有 id 和 `accepted` 事实，只补缺口；不要整仓重写。
- 只读源码，不修改业务代码。每条重要结论附 `evidence: [{ path, line?, symbol?, note? }]`，path 相对工作区根。
- 没有证据或用户确认的结论写 `status: proposed`；人确认后才写 `accepted`。不要为了「看起来完整」猜业务规则。
- 小批量写入，每批立即 `ddd_validate`；有 error 先修再继续。
- 不生成 Markdown 文件，不调用已移除的 `ddd_render`。模型信息只写 YAML。
- 不把类名、表名、目录名直接当成领域概念。先确认它在业务上代表什么。

## 流程

### 0. 确认范围与现状

1. `ddd_status` → 看 initialized、counts、validation。
2. 若已有模型：`ddd_query` 看总览；对该 context `ddd_query { context }` 看完整文档。先记下已存在 id，别重复或覆盖。
3. 轻量阅读仓库顶层：README、package/workspace 配置、目录结构、schema/migration、现有设计文档。不要一开始遍历整个 monorepo。
4. 运行 `ddd_scan { mode: 'coupling', scope, limit: 200 }` 找边界候选；必要时 `ddd_scan { mode: 'symbols' }` 找领域候选符号。
5. 先给出一份**上下文地图提案**，再落盘：

```text
| 候选上下文 id | 职责 | codeRoots | 证据 | 置信度 / 待确认 |
| --- | --- | --- | --- | --- |
| order | 订单生命周期和订单规则 | src/order | src/order/Order.ts:12 | 高 |

| from → to | pattern | 证据 |
| --- | --- | --- |
```

边界不明确时最多集中问用户一次；用户没答时，先写高置信度部分，其余列在「待确认」。上下文 id 用稳定的 kebab-case。

### 1. 初始化骨架

- 没有 `.ddd/` 才调 `ddd_init`；已有则跳过。
- `ddd_upsert` 建 contexts 和 relationship。常用字段：`name`、`subdomain` (core/supporting/generic)、`description`、`owner`、`codeRoots`、`tags`、`evidence`；关系用 `from`、`to`、`pattern`、`description`。
- 先调 `ddd_validate` 确认骨架成立。

### 2. 通用语言（glossary）

- 从领域代码、类型/状态/枚举、校验错误、文档和用户用语里提取术语。
- 每条写 `term`、`definition`、`aliases`、`antiExamples`（如果有）；附 evidence。
- 不要把每个类名都变成术语。拿不准的 `status: proposed`。

### 3. 战术模型（按聚合推进，一次一个上下文）

每个聚合按以下顺序落盘：

1. **aggregate**：`name`、`root`（实体 id）、`invariants`、`stateMachine`、`commands`、`events`、`services`、`repository`、`description`。
2. **entity / valueObject**：`aggregate`、`isRoot`、`identity`、`attributes: [{ name, type, required?, description? }]`。
3. **invariant**：`statement`、`scope`（聚合 id）、`severity` (must/should)、`ruleType`、`status`。规则必须能在代码、测试或用户确认中找到依据。
4. **stateMachine**：`aggregate`、`states`、`transitions`、`initialState`、`terminalStates`。
5. **domainEvent / command / policy**：
   - 命令是意图，由聚合处理；领域事件是已经发生的事实，由聚合发布。
   - 归属关系写到 `aggregate.commands[]` / `aggregate.events[]`（UI 的聚合泳道依赖这组数组），事件/命令上的 `aggregate` 字段可选但不是唯一来源。
   - **不要**凭空画「某命令必然产生某事件」的一对一关系；只有代码或策略能证明时才写。
   - policy 用 `when`（domainEvent id）和 `then`（command id）表达「事件 → 后续命令」。
6. **service / repository / useCase / readModel**：只写证据充分的。

一个聚合的 upsert 样例：

```json
{"kind":"aggregate","context":"ordering","id":"order","data":{"name":"订单","root":"order-entity","invariants":["order-total"],"stateMachine":"order-lifecycle","commands":["place-order"],"events":["order-placed"],"repository":"order-repository"}}
```

接着写被它引用的条目。引用不存在的 id 会让 `ddd_validate` 报错。

### 4. 增量验证与补齐

- 每批约 5–15 条，之后 `ddd_validate { limit: 50 }`；先修 error。
- 用 `ddd_scan { mode: 'gaps' }` 查缺 evidence、缺不变量、缺状态机。
- 知道有缺口但证据不足时，写 `status: proposed` 并在 `note` 里说明；不要用「大概是」填满字段。
- 最后 `ddd_status` 检查总览；`ddd_query` 随机抽查一个上下文确认引用关系。

### 5. 收尾报告

告诉用户：

- 建了哪些 context、aggregate、invariant、状态机等（只报数量）；
- evidence 覆盖多少；还有哪些 proposed / 待确认；
- 哪些区域没有建模 / 没读 / 有冲突；
- 下一步需要人工确认的 id 列表。

只有用户明确要求时才创建 commit / tag。模型的 Git tag 是版本增量比较的基线。

## 常见错误

- 把每个 service 类都建作 aggregate，或把每张表都当作限界上下文。
- 没有 evidence 就把猜测写成 accepted。
- 只写 command.aggregate / event.aggregate 而不更新 aggregate.commands[] / aggregate.events[]，导致面板显示「未归属聚合」。
- 一次性 `ddd_upsert` 上百条不可信条目，之后再改。
- 把没读过的目录说成「已覆盖」。
