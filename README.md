# DSH DDD 建模台

在代码仓库里维护一份 **DDD 领域模型**：战略设计（限界上下文、上下文关系、通用语言）和战术设计（聚合、实体、值对象、领域事件、命令、不变量、状态机、领域服务、仓储、工厂、策略、用例、读模型、决策记录）。

仓库自带 DataOps 示例模型（`.ddd/`）；YAML 是唯一事实来源，侧栏的 **领域模型** 面板是只读可视化。建模动作通过 DSH 对话里的 `ddd_*` 工具完成。

## 快速开始

1. 对 Agent 说：**“用 ddd_init 初始化 DDD 模型，项目叫 XXX”**。
2. 创建第一个限界上下文：

   ```json
   {"kind":"context","id":"ordering","data":{"name":"订单","subdomain":"core","description":"下单、支付与履约","codeRoots":["src/ordering"]}}
   ```

3. 用 `ddd_scan` 从源码找候选符号和证据（只读、不执行源码），再用 `ddd_upsert` 写入 `glossary`、`aggregate`、`invariant`、`stateMachine` 等。
4. `ddd_validate`。打开左侧栏的 **领域模型** 即可浏览。

最小心智模型：**先有 context，再在 context 里放东西；每个重要结论附 `evidence`；拿不准的用 `status: proposed`，人确认后再 `accepted`。**

## 配套 SKILL

插件附带 [skills/ddd-model-from-code/SKILL.md](skills/ddd-model-from-code/SKILL.md)：

- SKILL 名称：`ddd-model-from-code`
- 用途：基于已有代码仓建立 / 还原 / 补齐 DDD 领域模型
- 流程：先看现状和边界候选 → 候选上下文地图提案 → 术语 → 聚合 / 实体 / 不变量 / 状态机 / 事件 / 命令 / 策略 → 分批 validate / gaps → 待确认清单
- 约束：证据优先、`proposed` 人工确认、不整仓一次生成、不生成 Markdown

如果运行环境有 `skills` 服务，插件会自动把这份 SKILL 注册进 skill catalog；也可以把该目录原样复制给内网的其他 Skill 加载器。

## 工具

| 工具 | 作用 |
|---|---|
| `ddd_status` | 是否初始化、计数、上下文、校验概览。开始先调。 |
| `ddd_init` | 创建 `.ddd/`：project.yaml、contexts.yaml、decisions.yaml。 |
| `ddd_query` | 读模型：无 kind 给总览；带 context 给该上下文完整文档；指定 kind 按 context/id/search/limit 过滤。 |
| `ddd_upsert` | 增改条目，可单条或 `items` 批量；默认浅合并，`replace:true` 整条替换；写后自动校验。 |
| `ddd_delete` | 删除条目；删 context 默认拒绝（有关系引用），`force:true` 会同时删相关 relationships 与 context 文件。不级联清理引用，删后跑 `ddd_validate`。 |
| `ddd_validate` | 校验 YAML、id 唯一性、引用完整性、状态机合法性、evidence 文件存在性；给计数与完整度。 |
| `ddd_scan` | 从源码取证：`symbols`（候选符号+file:line）、`coupling`（import 目录耦合）、`gaps`（模型缺口）。 |

### ddd_upsert 的 kind

`context`、`relationship`、`decision` 之外，其余 kind 都必须给 `context`：

`glossary`、`aggregate`、`entity`、`valueObject`、`domainEvent`、`command`、`service`、`policy`、`repository`、`factory`、`invariant`、`stateMachine`、`useCase`、`readModel`。

`data` 里只传要写的字段；已有条目按浅合并更新。id 省略时按 name/term 生成。`evidence` 接受字符串路径或 `{path, symbol?, line?, note?}`。

## 模型清单（DDD 方法论）

| kind | DDD 概念 | 关键字段 |
|---|---|---|
| `context` | 限界上下文 / 子域 | id, name, subdomain(core/supporting/generic), description, owner, status, codeRoots, tags, evidence |
| `relationship` | 上下文映射 | id, from, to, pattern(partnership / shared-kernel / customer-supplier / conformist / anti-corruption-layer / open-host-service / published-language / separate-ways), description, contract |
| `glossary` | 通用语言 | term, definition, aliases, antiExamples, status, owner, evidence |
| `aggregate` | 聚合 | name, root(实体 id), invariants[], stateMachine, commands[], events[], services[], repository, description |
| `entity` | 实体 / 聚合根 | aggregate, isRoot, identity[], attributes[], description |
| `valueObject` | 值对象 | aggregate, attributes[], description |
| `domainEvent` | 领域事件 | name, aggregate, description, payload[] |
| `command` | 命令 | name, aggregate, actor, description |
| `service` | 领域服务 | name, description, operations[] |
| `policy` | 策略（事件→命令） | when(domainEvent id), then(command id), condition, description |
| `repository` | 仓储 | name, aggregate, description, methods[] |
| `factory` | 工厂 | name, creates(aggregate id), description |
| `invariant` | 不变量 / 业务规则 | statement, scope(aggregate id), ruleType, severity(must/should), status, evidence |
| `stateMachine` | 状态机 | name, aggregate, states[{id,name}], transitions[{from,to,on,guard,effects}], initialState, terminalStates[], evidence |
| `useCase` | 用例 / 领域故事 | name, actor, description, steps[], involves[] |
| `readModel` | 读模型 | name, description |
| `decision` | 决策记录 | title, decision, context, status, date, evidence |

约定：id 在同一个上下文 / 同一个集合里唯一；引用不存在的 id 会报 error；`evidence` 文件不存在报 warning。`status` 可取 proposed / accepted / deprecated；context 的 status 可取 draft / active / deprecated。

## .ddd 目录

```
.ddd/
  project.yaml           # name, description, sourceRoots, language, createdAt, updatedAt
  contexts.yaml          # contexts[] + relationships[]
  contexts/<id>.yaml     # glossary / aggregates / entities / valueObjects / ...
  decisions.yaml         # decisions[]
  references/            # evidence 来源文件（可选）
```

YAML 是唯一事实来源。模型管理不再生成 Markdown 视图文件。

## 源码取证（不是执行）

`ddd_scan mode=symbols` 只用正则扫描 `.ts/.tsx/.js/.jsx/.mjs/.cjs/.java/.kt/.go/.rs/.py/.sql/.graphql/.proto`，抽出 class / interface / enum / type / function / table 等候选，按名称后缀提示 DDD kind（Repository → repository，Service → service，…）。同时跳过 node_modules / .git / dist / build 等目录，并限制读取大小。

`mode=coupling` 按 import/require 的近似统计给出目录之间的边，**只是边界候选提示，不是精确依赖图**。
`mode=gaps` 列出缺 evidence / 缺不变量 / 缺状态机的条目——只是提示，不是硬性要求。

## 侧栏面板

**领域模型** 主面板是只读视图：工作区选择、模型统计、校验问题、上下文卡片、上下文关系、上下文内的术语 / 聚合 / 不变量 / 状态机 / 事件命令 / 其它模型 / 决策。面板数据来自 Host 的只读 API `/ddd-modeler/api`，不会修改 YAML。

工作区下拉还会列出每个已注册 workspace 的 linked Git worktree（标题带 `(worktree)`）。模型放在 `enter_worktree` 的 worktree 中时，选对应条目即可查看和比较版本；`ddd_*` 工具用的是当前会话的 workingDirectory。

## 配置

在 `cordis.patch.yml` 的 `ddd-modeler` row 配置：

```yaml
config:
  modelDir: .ddd      # 相对仓库根
  enablePrompt: true  # 是否注入 DDD modeler 系统提示段
```

## 限制（v1）

- 不自动改名引用、不做级联删除；`ddd_validate` 会给出悬空引用。
- 扫描是正则级别，不是 AST；跨语言导入闭包/运行期依赖不完整。
- 面板只读，写入只经 Agent 工具；没有自由拖拽的图编辑器（上下文地图是 SVG 渲染）。
- 证据的 `line` 是快照，不是行级追踪；文件存在性会检查。

## 开发 / 测试

```bash
node --test test/*.test.mjs
```

## 界面

![DDD 建模台主面板：上下文、统计、校验和模型详情](docs/ui-overview.jpg)

截图来自 2026-12-19 在 DSH 中实际打开的「领域模型」主面板（DataOps 示例工作区：5 个限界上下文、34 个术语、9 个聚合、32 条不变量、5 个状态机）。

数据 CI/CD 上下文 · 聚合视图（pipeline-run / artifact-bundle）：

![数据 CI/CD 上下文的聚合视图](docs/ui-data-cicd.jpg)

事件·命令·策略页（修复 attrText 的 t 未定义崩溃后）：

![事件、命令与策略页](docs/ui-events-fixed.jpg)

上下文地图（点击节点切换上下文）：

![上下文地图](docs/ui-context-map.jpg)

状态机（分层自动布局）：

![状态机图](docs/ui-state-machine.jpg)

聚合根/实体的结构化属性视图（name / type / required / description 分列）：

![聚合属性视图](docs/ui-aggregate-attrs.jpg)

术语卡片：

![术语卡片](docs/ui-glossary-cards.jpg)

事件卡片：

![事件卡片](docs/ui-events-cards.jpg)

全局搜索（跨上下文，支持状态筛选；按 / 聚焦）：

![全局搜索](docs/ui-search-results.jpg)

证据覆盖与点击 evidence 后展开的源码片段：

![证据预览](docs/ui-evidence-preview.jpg)

版本增量：基于当前分支与基线 tag 的 Git 差异，展示语义模型变更、影响候选和改漏改错检查：

![版本增量](docs/ui-version-diff.jpg)

事件·命令·策略改为按聚合的泳道视图：命令 → 聚合 → 领域事件，下面是事件 → 策略 → 命令的回路：

![事件命令与聚合关系](docs/ui-event-flow.jpg)

没有归属聚合的命令/事件会被单独标出来：

![未归属聚合](docs/ui-event-flow-orphan.jpg)
