/**
 * Client half of DSH DDD modeler.
 * A read-only "DDD 建模台" main panel that reads the current repository's
 * .ddd YAML snapshot from the host API. Model edits go through ddd_* tools.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-ddd-modeler',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useMemo, useState } = React
    const toArray = (value) => (Array.isArray(value) ? value : [])
    const NS = 'dddModeler'
    const API = '/ddd-modeler/api'
    const PANEL_ID = 'ddd-modeler'
    const PANEL_ORDER = 38
    const STORAGE_KEY = 'dsh.dddModeler.workspaceId'

    const DICTIONARIES = {
      zh: {
        title: 'DDD 建模台',
        subtitle: '仓库内 YAML 领域模型 · 只读视图',
        kicker: '领域驱动设计',
        workspace: '工作区',
        refresh: '刷新',
        loading: '正在读取领域模型…',
        loadError: '加载失败',
        retry: '重试',
        noWorkspaces: '还没有可用的工作区。',
        noModel: '无模型',
        notInitialized: '这个工作区还没有 DDD 模型。',
        initHint: '在对话里对 Agent 说：“用 ddd_init 初始化 DDD 模型”。初始化后再创建限界上下文和领域模型。',
        contexts: '限界上下文',
        contextMap: '上下文地图',
        relationDetails: '关系说明',
        mapHint: '点击节点切换上下文；箭头 = 上游 → 下游',
        coverage: '建模完整度',
        covTerms: '术语定义',
        covInvariants: '聚合有不变量',
        covStateMachines: '聚合有状态机',
        covEvidence: '条目有证据',
        searchPlaceholder: '搜索模型…（按 / 聚焦）',
        filterPlaceholder: '筛选当前 tab…',
        searchAll: '全部状态',
        searchProposed: 'proposed',
        searchAccepted: 'accepted',
        searchFilterLabel: '按状态筛选',
        searchNoResults: '没有匹配的条目',
        searchResultCount: '匹配条目',
        viewLabel: '视图',
        viewModel: '模型',
        versionDiff: '版本增量',
        versionDiffHint: '基于当前分支与基线 tag 的 Git 差异，识别模型级增量和联动影响。',
        diffNoGit: '当前工作区不是 Git 仓库',
        diffNoGitHint: '把 .ddd 模型放到代码仓后，就可以按版本 tag 查看增量。',
        diffNoTags: '当前分支没有可达的版本 tag',
        diffNoTagsHint: '发布后给分支打一个 tag，例如 git tag v2.4.0，再回来选择它作为基线。',
        diffBaseTag: '基线 tag',
        diffIncludeWorktree: '含未提交修改',
        diffAdded: '新增',
        diffModified: '修改',
        diffRemoved: '删除',
        diffImpactCandidates: '联动影响候选',
        diffImpactHint: '根据引用关系推出来的候选，请确认是否需要同步修改；候选不等于必须改。',
        diffChangesTitle: '模型变化',
        diffNoChanges: '相对这个 tag 没有模型变化',
        diffContexts: '涉及上下文',
        diffChecks: '改漏改错检查',
        diffCommits: '提交',
        diffFiles: '变更文件',
        diffContracts: '相关上下文契约',
        diffMapHint: '节点右上角是变化数；点击节点筛选下面的变化清单',
        diffGlobalScope: '全局',
        diffClearFilter: '清除筛选',
        diffValidationIssues: '校验问题',
        diffDirty: '未提交',
        diffCurrentBranch: '当前分支',
        diffPending: '待确认',
        eventFlowHint: '命令是意图，由聚合处理；聚合状态改变后发布领域事件；策略监听事件并触发后续命令。',
        unassignedAggregate: '未归属聚合',
        unassignedAggregateHint: '这些命令或事件没有通过 aggregate.commands / aggregate.events 关联到聚合，建议补充关系或新建聚合。',
        evidencePreview: '证据预览',
        evidenceLoadError: '无法读取这个证据文件',
        closePreview: '关闭',
        jumpHint: '点击跳转并定位',
        noRelations: '还没有上下文关系。',
        pickContext: '选一个上下文查看细节',
        validation: '校验',
        validationOk: '模型校验通过',
        validationWarn: '有需要审阅的警告',
        validationError: '模型有校验错误',
        showIssues: '查看问题',
        hideIssues: '收起问题',
        showingIssues: '显示前',
        allDecisions: '全部决策 · 跨上下文',
        allDecisionsHint: '各上下文的决策请到该上下文的「决策」页签查看；这里是跨上下文的补充清单。',
        error: '错误',
        warning: '警告',
        overview: '概览',
        glossary: '术语',
        aggregates: '聚合',
        invariants: '不变量',
        states: '状态机',
        events: '事件·命令·策略',
        other: '其它模型',
        decisions: '决策',
        noDescription: '（暂无说明）',
        noGlossary: '还没有通用语言术语。',
        noAggregates: '还没有聚合。',
        noInvariants: '还没有不变量。',
        noStates: '还没有状态机。',
        noEvents: '还没有领域事件或命令。',
        noOther: '还没有其它模型。',
        noDecisions: '还没有决策记录。',
        noData: '—',
        fieldTerm: '术语',
        fieldDefinition: '定义',
        fieldAliases: '别名',
        fieldAnti: '反例',
        fieldStatus: '状态',
        fieldEvidence: '证据',
        fieldOwner: '负责人',
        fieldDescription: '说明',
        fieldCodeRoots: '代码范围',
        fieldTags: '标签',
        fieldName: '名称',
        fieldId: 'id',
        fieldRoot: '聚合根',
        fieldEntities: '实体',
        fieldValueObjects: '值对象',
        fieldAttributes: '属性',
        fieldIdentity: '标识',
        fieldIsRoot: '根',
        fieldStatement: '陈述',
        fieldScope: '范围',
        fieldSeverity: '级别',
        fieldInitial: '初始状态',
        fieldTerminal: '终态',
        fieldStates: '状态',
        fieldTransitions: '状态迁移',
        fieldFrom: '从',
        fieldTo: '到',
        fieldOn: '触发',
        fieldGuard: '守卫',
        fieldEffects: '效果',
        fieldPayload: '载荷',
        fieldActor: '执行者',
        fieldWhen: '当',
        fieldThen: '则',
        fieldCondition: '条件',
        fieldMethods: '方法',
        fieldCreates: '创建聚合',
        fieldOperations: '操作',
        fieldSteps: '步骤',
        fieldInvolves: '涉及',
        fieldType: '类型',
        fieldDecision: '决策',
        fieldDate: '日期',
        subcore: '核心域',
        subsupporting: '支撑域',
        subgeneric: '通用子域',
        subunknown: '未分类子域',
        countContexts: '上下文',
        countGlossary: '术语',
        countAggregate: '聚合',
        countInvariant: '不变量',
        countStateMachine: '状态机',
        countDomainEvent: '领域事件',
        countCommand: '命令',
        countEntity: '实体',
        countValueObject: '值对象',
        countService: '领域服务',
        countPolicy: '策略',
        countRepository: '仓储',
        countFactory: '工厂',
        countUseCase: '用例',
        countReadModel: '读模型',
        countRelationship: '关系',
        countDecision: '决策',
        relationArrow: '→',
        noEvidence: '无',
        statsMore: '其它',
        objectCount: '项',
        panelLabel: '领域模型',
        refreshHint: '重新读取当前工作区的模型',
        termsMore: '项术语',
        emptyModelHint: '模型里还没有条目。',
      },
      en: {
        title: 'DDD modeler',
        subtitle: 'Repository YAML domain model · read-only view',
        kicker: 'Domain-driven design',
        workspace: 'Workspace',
        refresh: 'Refresh',
        loading: 'Loading the domain model…',
        loadError: 'Failed to load',
        retry: 'Retry',
        noWorkspaces: 'No workspaces are available.',
        noModel: 'no model',
        notInitialized: 'This workspace has no DDD model yet.',
        initHint: 'Ask the agent: “use ddd_init to initialize the DDD model”. Then add bounded contexts and domain models.',
        contexts: 'Bounded contexts',
        contextMap: 'Context map',
        relationDetails: 'Relationship details',
        mapHint: 'Click a node to switch context; arrows point upstream → downstream',
        coverage: 'Model coverage',
        covTerms: 'Terms defined',
        covInvariants: 'Aggregates with invariants',
        covStateMachines: 'Aggregates with state machine',
        covEvidence: 'Items with evidence',
        searchPlaceholder: 'Search the model… (press /)',
        filterPlaceholder: 'Filter this tab…',
        searchAll: 'All status',
        searchProposed: 'proposed',
        searchAccepted: 'accepted',
        searchFilterLabel: 'Filter by status',
        searchNoResults: 'No matching items',
        searchResultCount: 'Matches',
        viewLabel: 'View',
        viewModel: 'Model',
        versionDiff: 'Version increments',
        versionDiffHint: 'Semantic model delta and impact between the current branch and a baseline tag.',
        diffNoGit: 'This workspace is not a Git repository',
        diffNoGitHint: 'Once the .ddd model lives in the code repository, version tags become readable here.',
        diffNoTags: 'No reachable version tag on this branch',
        diffNoTagsHint: 'Tag a release first (for example git tag v2.4.0), then pick it as the baseline.',
        diffBaseTag: 'Baseline tag',
        diffIncludeWorktree: 'Include uncommitted',
        diffAdded: 'Added',
        diffModified: 'Modified',
        diffRemoved: 'Removed',
        diffImpactCandidates: 'Impact candidates',
        diffImpactHint: 'These models are linked by references to changed items. Review them; candidates do not have to change.',
        diffChangesTitle: 'Model changes',
        diffNoChanges: 'No model changes against this tag',
        diffContexts: 'Contexts',
        diffChecks: 'Change checks',
        diffCommits: 'Commits',
        diffFiles: 'Changed files',
        diffContracts: 'Related context contracts',
        diffMapHint: 'The badge is the change count; click a node to filter the change list below.',
        diffGlobalScope: 'Global',
        diffClearFilter: 'Clear filter',
        diffValidationIssues: 'Validation issues',
        diffDirty: 'uncommitted',
        diffCurrentBranch: 'Current branch',
        diffPending: 'To review',
        eventFlowHint: 'Commands express intent and are handled by an aggregate; the aggregate publishes domain events after state changes; policies listen to events and trigger follow-up commands.',
        unassignedAggregate: 'No aggregate owner',
        unassignedAggregateHint: 'These commands or events are not linked to an aggregate through aggregate.commands / aggregate.events. Add the relation or create an aggregate.',
        evidencePreview: 'Evidence preview',
        evidenceLoadError: 'Could not read this evidence file',
        closePreview: 'Close',
        jumpHint: 'Open and locate',
        noRelations: 'No context relationships yet.',
        pickContext: 'Pick a context to inspect',
        validation: 'Validation',
        validationOk: 'Model validation passes',
        validationWarn: 'Warnings to review',
        validationError: 'The model has validation errors',
        showIssues: 'Show issues',
        hideIssues: 'Hide issues',
        showingIssues: 'Showing',
        allDecisions: 'All decisions · across contexts',
        allDecisionsHint: 'Per-context decisions live in that context’s Decisions tab; this is the cross-context appendix.',
        error: 'Error',
        warning: 'Warning',
        overview: 'Overview',
        glossary: 'Glossary',
        aggregates: 'Aggregates',
        invariants: 'Invariants',
        states: 'State machines',
        events: 'Events, commands & policies',
        other: 'Other models',
        decisions: 'Decisions',
        noDescription: '(no description)',
        noGlossary: 'No ubiquitous-language terms yet.',
        noAggregates: 'No aggregates yet.',
        noInvariants: 'No invariants yet.',
        noStates: 'No state machines yet.',
        noEvents: 'No domain events or commands yet.',
        noOther: 'No other models yet.',
        noDecisions: 'No decisions yet.',
        noData: '—',
        fieldTerm: 'Term',
        fieldDefinition: 'Definition',
        fieldAliases: 'Aliases',
        fieldAnti: 'Anti-examples',
        fieldStatus: 'Status',
        fieldEvidence: 'Evidence',
        fieldOwner: 'Owner',
        fieldDescription: 'Description',
        fieldCodeRoots: 'Code roots',
        fieldTags: 'Tags',
        fieldName: 'Name',
        fieldId: 'id',
        fieldRoot: 'Aggregate root',
        fieldEntities: 'Entities',
        fieldValueObjects: 'Value objects',
        fieldAttributes: 'Attributes',
        fieldIdentity: 'Identity',
        fieldIsRoot: 'Root',
        fieldStatement: 'Statement',
        fieldScope: 'Scope',
        fieldSeverity: 'Severity',
        fieldInitial: 'Initial state',
        fieldTerminal: 'Terminal states',
        fieldStates: 'States',
        fieldTransitions: 'Transitions',
        fieldFrom: 'From',
        fieldTo: 'To',
        fieldOn: 'On',
        fieldGuard: 'Guard',
        fieldEffects: 'Effects',
        fieldPayload: 'Payload',
        fieldActor: 'Actor',
        fieldWhen: 'When',
        fieldThen: 'Then',
        fieldCondition: 'Condition',
        fieldMethods: 'Methods',
        fieldCreates: 'Creates aggregate',
        fieldOperations: 'Operations',
        fieldSteps: 'Steps',
        fieldInvolves: 'Involves',
        fieldType: 'Type',
        fieldDecision: 'Decision',
        fieldDate: 'Date',
        subcore: 'Core domain',
        subsupporting: 'Supporting domain',
        subgeneric: 'Generic subdomain',
        subunknown: 'Unclassified subdomain',
        countContexts: 'Contexts',
        countGlossary: 'Terms',
        countAggregate: 'Aggregates',
        countInvariant: 'Invariants',
        countStateMachine: 'State machines',
        countDomainEvent: 'Domain events',
        countCommand: 'Commands',
        countEntity: 'Entities',
        countValueObject: 'Value objects',
        countService: 'Domain services',
        countPolicy: 'Policies',
        countRepository: 'Repositories',
        countFactory: 'Factories',
        countUseCase: 'Use cases',
        countReadModel: 'Read models',
        countRelationship: 'Relationships',
        countDecision: 'Decisions',
        relationArrow: '→',
        noEvidence: 'none',
        statsMore: 'Other',
        objectCount: 'items',
        panelLabel: 'Domain model',
        refreshHint: 'Reload the model for this workspace',
        termsMore: 'terms',
        emptyModelHint: 'The model has no entries yet.',
      },
    }

    const STYLES = [
      '.dddm-page { box-sizing: border-box; height: 100%; overflow: auto; padding: calc(28px + var(--dsh-frame-top-clearance, 0px)) clamp(16px, 4vw, 40px) 64px max(clamp(16px, 4vw, 40px), var(--dsh-frame-leading-clearance, 0px)); background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); }',
      '.dddm-inner { width: 100%; max-width: 1080px; margin: 0 auto; display: flex; flex-direction: column; gap: 20px; }',
      '.dddm-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 14px; }',
      '.dddm-kicker { color: var(--dsw-alias-label-tertiary); font-size: 11px; letter-spacing: .12em; text-transform: uppercase; font-weight: 500; }',
      '.dddm-head h1 { margin: 4px 0 4px; font-size: 20px; line-height: 1.25; letter-spacing: -.01em; }',
      '.dddm-sub { margin: 0; color: var(--dsw-alias-label-tertiary); font-size: 13px; }',
      '.dddm-toolbar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }',
      '.dddm-toolbarLabel { color: var(--dsw-alias-label-tertiary); font-size: 12px; }',
      '.dddm-select, .dddm-button { font: inherit; font-size: 13px; color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px; padding: 6px 10px; }',
      '.dddm-select { max-width: 280px; }',
      '.dddm-button { cursor: pointer; }',
      '.dddm-button:hover { background: var(--dsw-alias-interactive-bg-hover); }',
      '.dddm-select:focus-visible, .dddm-button:focus-visible, .dddm-context:focus-visible, .dddm-tab:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; }',
      '.dddm-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(112px, 1fr)); gap: 10px; }',
      '.dddm-stat { padding: 12px 14px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-layer-1); }',
      '.dddm-statValue { font-size: 22px; font-weight: 500; line-height: 1.2; font-variant-numeric: tabular-nums; }',
      '.dddm-statLabel { margin-top: 2px; color: var(--dsw-alias-label-tertiary); font-size: 12px; }',
      '.dddm-sectionTitle { margin: 0 0 10px; font-size: 15px; line-height: 1.4; }',
      '.dddm-context-detail { scroll-margin-top: 16px; }',
      '.dddm-allDecisions { border: 1px solid var(--dsw-alias-border-l2); border-radius: 12px; padding: 10px 14px; background: var(--dsw-alias-bg-layer-1); }',
      '.dddm-allDecisionsSummary { cursor: pointer; font-size: 13px; color: var(--dsw-alias-label-secondary); }',
      '.dddm-allDecisions[open] .dddm-allDecisionsSummary { margin-bottom: 8px; color: var(--dsw-alias-label-primary); }',
      '.dddm-contextGrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px; }',
      '.dddm-context { display: flex; flex-direction: column; align-items: flex-start; gap: 5px; text-align: left; width: 100%; padding: 12px 14px; cursor: pointer; color: inherit; font: inherit; background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l2); border-radius: 12px; }',
      '.dddm-context:hover { background: var(--dsw-alias-interactive-bg-hover); }',
      '.dddm-context[data-active="true"] { border-color: var(--dsw-alias-state-business-primary); box-shadow: inset 0 0 0 1px var(--dsw-alias-state-business-primary); }',
      '.dddm-contextName { font-size: 14px; font-weight: 500; }',
      '.dddm-contextDesc { color: var(--dsw-alias-label-tertiary); font-size: 12px; line-height: 1.5; }',
      '.dddm-badge { display: inline-flex; align-items: center; padding: 1px 8px; border-radius: 999px; font-size: 11px; line-height: 1.6; background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 10%, transparent); color: var(--dsw-alias-state-business-primary); white-space: nowrap; }',
      '.dddm-badge[data-kind="warn"] { background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 14%, transparent); color: var(--dsw-alias-state-warn-label); }',
      '.dddm-badge[data-kind="success"] { background: var(--dsw-alias-state-success-tertiary); color: var(--dsw-alias-state-success-primary); }',
      '.dddm-badge[data-kind="error"] { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent); color: var(--dsw-alias-state-error-primary); }',
      '.dddm-issues { border: 1px solid var(--dsw-alias-border-l2); border-left: 3px solid var(--dsw-alias-state-warn-primary); border-radius: 10px; padding: 10px 14px; font-size: 13px; }',
      '.dddm-issues[data-severity="error"] { border-left-color: var(--dsw-alias-state-error-primary); }',
      '.dddm-issues summary { cursor: pointer; color: var(--dsw-alias-label-secondary); }',
      '.dddm-issues ul { margin: 8px 0 0; padding-left: 18px; color: var(--dsw-alias-label-secondary); line-height: 1.6; }',
      '.dddm-ok { color: var(--dsw-alias-state-success-primary); font-size: 12px; }',
      '.dddm-relList { display: flex; flex-direction: column; gap: 6px; }',
      '.dddm-rel { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px; font-size: 13px; }',
      '.dddm-relPattern { color: var(--dsw-alias-label-tertiary); font-size: 12px; }',
      '.dddm-tabs { display: flex; flex-wrap: wrap; gap: 2px; border-bottom: 1px solid var(--dsw-alias-border-l2); margin-top: 4px; }',
      '.dddm-tab { border: 0; border-bottom: 2px solid transparent; padding: 8px 10px; font: inherit; font-size: 13px; color: var(--dsw-alias-label-secondary); background: transparent; cursor: pointer; }',
      '.dddm-tab:hover { color: var(--dsw-alias-label-primary); }',
      '.dddm-tab[data-active="true"] { color: var(--dsw-alias-label-primary); border-bottom-color: var(--dsw-alias-state-business-primary); }',
      '.dddm-tabCount { color: var(--dsw-alias-label-tertiary); font-size: 11px; margin-left: 4px; font-variant-numeric: tabular-nums; }',
      '.dddm-card { border: 1px solid var(--dsw-alias-border-l2); border-radius: 12px; padding: 14px 16px; background: var(--dsw-alias-bg-layer-1); margin-bottom: 10px; }',
      '.dddm-card h3 { margin: 0; font-size: 15px; }',
      '.dddm-card h4 { margin: 14px 0 6px; font-size: 12px; color: var(--dsw-alias-label-tertiary); font-weight: 500; }',
      '.dddm-cardHead { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }',
      '.dddm-desc { margin: 6px 0 0; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.65; white-space: pre-wrap; }',
      '.dddm-code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: var(--dsw-alias-label-tertiary); }',
      '.dddm-meta { display: flex; flex-wrap: wrap; gap: 6px 16px; color: var(--dsw-alias-label-tertiary); font-size: 12px; }',
      '.dddm-tableWrap { overflow-x: auto; }',
      '.dddm-table { width: 100%; border-collapse: collapse; font-size: 13px; line-height: 1.55; }',
      '.dddm-table th { text-align: left; font-weight: 500; color: var(--dsw-alias-label-tertiary); padding: 6px 8px 6px 0; white-space: nowrap; }',
      '.dddm-table td { border-top: 1px solid var(--dsw-alias-border-l1); padding: 7px 8px 7px 0; vertical-align: top; overflow-wrap: anywhere; }',
      '.dddm-table td:last-child { padding-right: 0; }',
      '.dddm-empty { color: var(--dsw-alias-label-tertiary); font-size: 13px; padding: 10px 0; }',
      '.dddm-chipList { display: flex; flex-wrap: wrap; gap: 6px; }',
      '.dddm-state { display: inline-flex; align-items: center; padding: 3px 9px; border-radius: 7px; border: 1px solid var(--dsw-alias-border-l2); font-size: 12px; }',
      '.dddm-state[data-initial="true"] { border-color: var(--dsw-alias-state-business-primary); }',
      '.dddm-note { color: var(--dsw-alias-label-tertiary); font-size: 12px; line-height: 1.6; }',
      '.dddm-emptyBig { border: 1px dashed var(--dsw-alias-border-l3); border-radius: 14px; padding: 28px 20px; text-align: center; }',
      '.dddm-emptyBig h2 { margin: 0 0 8px; font-size: 18px; }',
      '.dddm-emptyBig p { margin: 0 auto; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.6; max-width: 560px; }',
      '.dddm-error { border: 1px solid var(--dsw-alias-state-error-primary); border-radius: 10px; padding: 10px 14px; color: var(--dsw-alias-state-error-primary); font-size: 13px; }',
      '.dddm-path { color: var(--dsw-alias-label-tertiary); font-size: 11px; overflow-wrap: anywhere; }',
      '.dddm-kv { display: flex; flex-wrap: wrap; gap: 4px 12px; margin: 6px 0; font-size: 12px; color: var(--dsw-alias-label-secondary); }',
      '@media (max-width: 600px) { .dddm-head h1 { font-size: 18px; } .dddm-stats { grid-template-columns: repeat(2, 1fr); } }',
      '.dddm-page { padding: calc(18px + var(--dsh-frame-top-clearance, 0px)) clamp(14px, 2.5vw, 28px) 44px max(clamp(14px, 2.5vw, 28px), var(--dsh-frame-leading-clearance, 0px)); }',
      '.dddm-inner { max-width: 1180px; gap: 12px; }',
      '.dddm-head { align-items: center; gap: 8px; }',
      '.dddm-kicker { display: none; }',
      '.dddm-head h1 { margin: 0 0 2px; font-size: 18px; }',
      '.dddm-sub { font-size: 12px; }',
      '.dddm-stats { display: flex; gap: 0; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; overflow: hidden; background: var(--dsw-alias-bg-layer-1); }',
      '.dddm-stat { flex: 1 1 0; min-width: 0; padding: 6px 12px; border: 0; border-radius: 0; background: transparent; }',
      '.dddm-stat + .dddm-stat { border-left: 1px solid var(--dsw-alias-border-l1); }',
      '.dddm-statValue { font-size: 16px; line-height: 1.25; }',
      '.dddm-statLabel { font-size: 11px; margin-top: 0; }',
      '.dddm-sectionTitle { margin: 0 0 5px; font-size: 14px; }',
      '.dddm-contextGrid { grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 6px; }',
      '.dddm-context { gap: 2px; padding: 7px 9px; border-radius: 10px; }',
      '.dddm-contextName { font-size: 13px; }',
      '.dddm-contextDesc { font-size: 11px; line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }',
      '.dddm-relList { display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 2px 16px; }',
      '.dddm-rel { gap: 4px; font-size: 12px; }',
      '.dddm-relPattern { font-size: 11px; }',
      '.dddm-issues { padding: 6px 10px; font-size: 12px; }',
      '.dddm-tab { padding: 5px 8px; font-size: 12.5px; }',
      '.dddm-tabs { margin-top: 0; }',
      '.dddm-card { padding: 10px 12px; margin-bottom: 6px; border-radius: 10px; }',
      '.dddm-card h3 { font-size: 14px; }',
      '.dddm-card h4 { margin: 8px 0 4px; }',
      '.dddm-desc { margin: 4px 0 0; font-size: 12px; line-height: 1.5; }',
      '.dddm-table { font-size: 12px; line-height: 1.45; }',
      '.dddm-table th { padding: 4px 6px 4px 0; }',
      '.dddm-table td { padding: 4px 6px 4px 0; }',
      '.dddm-meta { gap: 4px 12px; }',
      '.dddm-kv { gap: 2px 10px; margin: 4px 0; }',
      '.dddm-chipList { gap: 4px; }',
      '.dddm-state { padding: 2px 7px; font-size: 11px; }',
      '.dddm-empty { padding: 5px 0; font-size: 12px; }',
      '.dddm-allDecisions { padding: 8px 12px; border-radius: 10px; }',
      '.dddm-detailSticky { position: sticky; top: var(--dsh-frame-top-clearance, 0px); z-index: 4; background: var(--dsw-alias-bg-base); padding: 4px 0 0; }',
      '.dddm-tabsRow { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }',
      '.dddm-contextSwitch { margin-left: auto; font-size: 12px; white-space: nowrap; }',
      '.dddm-contextSwitch .dddm-select { padding: 3px 8px; font-size: 12px; max-width: 190px; }',
      '.dddm-mapWrap { border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-layer-1); padding: 4px 6px; overflow: hidden; }',
      '.dddm-map { display: block; width: 100%; height: auto; max-height: 300px; overflow: visible; }',
      '.dddm-mapEdge { stroke: var(--dsw-alias-label-tertiary); stroke-width: 1.4; opacity: .72; }',
      '.dddm-mapArrowHead { fill: var(--dsw-alias-label-tertiary); }',
      '.dddm-mapEdgeLabel { fill: var(--dsw-alias-label-tertiary); font-size: 10px; paint-order: stroke; stroke: var(--dsw-alias-bg-layer-1); stroke-width: 3px; stroke-linejoin: round; }',
      '.dddm-mapNode { cursor: pointer; outline: none; }',
      '.dddm-mapBox { fill: var(--dsw-alias-bg-layer-1); stroke: var(--dsw-alias-border-l2); stroke-width: 1.3; }',
      '.dddm-mapNode[data-subdomain="core"] .dddm-mapBox { stroke: var(--dsw-alias-state-business-primary); }',
      '.dddm-mapNode[data-subdomain="supporting"] .dddm-mapBox { stroke: var(--dsw-alias-state-success-primary); }',
      '.dddm-mapNode[data-subdomain="generic"] .dddm-mapBox { stroke: var(--dsw-alias-state-warn-primary); }',
      '.dddm-mapNode[data-active="true"] .dddm-mapBox { stroke-width: 2.2; fill: color-mix(in srgb, var(--dsw-alias-state-business-primary) 7%, var(--dsw-alias-bg-layer-1)); }',
      '.dddm-mapNode:hover .dddm-mapBox { fill: var(--dsw-alias-interactive-bg-hover); }',
      '.dddm-mapNode:focus-visible .dddm-mapBox { stroke-width: 2.2; }',
      '.dddm-mapName { fill: var(--dsw-alias-label-primary); font-size: 13px; }',
      '.dddm-mapSub { fill: var(--dsw-alias-label-tertiary); font-size: 10px; }',
      '.dddm-relDetails { margin-top: 3px; color: var(--dsw-alias-label-tertiary); font-size: 12px; }',
      '.dddm-relDetails summary { cursor: pointer; }',
      '.dddm-relDetails .dddm-relList { margin-top: 6px; }',
      '.dddm-smWrap { overflow-x: auto; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-layer-1); padding: 4px 6px; margin: 4px 0 8px; }',
      '.dddm-smSvg { display: block; width: 100%; height: auto; min-width: 520px; }',
      '.dddm-smEdge { fill: none; stroke: var(--dsw-alias-label-tertiary); stroke-width: 1.3; opacity: .7; }',
      '.dddm-smArrowHead { fill: var(--dsw-alias-label-tertiary); }',
      '.dddm-smBox { fill: var(--dsw-alias-bg-layer-1); stroke: var(--dsw-alias-border-l2); stroke-width: 1.2; }',
      '.dddm-smNode[data-initial="true"] .dddm-smBox { stroke: var(--dsw-alias-state-business-primary); }',
      '.dddm-smNode[data-terminal="true"] .dddm-smBox { stroke: var(--dsw-alias-state-success-primary); }',
      '.dddm-smText { fill: var(--dsw-alias-label-primary); font-size: 11px; }',
      '.dddm-smDot { fill: var(--dsw-alias-state-business-primary); }',
      '.dddm-mapHint { margin: 2px 0 0; font-size: 10px; color: var(--dsw-alias-label-tertiary); }',
      '.dddm-coverage { display: flex; flex-wrap: wrap; gap: 4px 16px; align-items: center; color: var(--dsw-alias-label-secondary); font-size: 11px; }',
      '.dddm-coverageLabel { color: var(--dsw-alias-label-tertiary); }',
      '.dddm-covItem { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }',
      '.dddm-meter { display: inline-block; width: 46px; height: 5px; border-radius: 3px; background: var(--dsw-alias-border-l1); overflow: hidden; }',
      '.dddm-meterFill { display: block; height: 100%; background: var(--dsw-alias-state-business-primary); border-radius: 3px; }',
      '.dddm-meterFill[data-level="mid"], .dddm-meterFill[data-level="low"] { background: var(--dsw-alias-state-warn-primary); }',
      '.dddm-covValue { font-variant-numeric: tabular-nums; color: var(--dsw-alias-label-tertiary); }',
      '.dddm-attrList { display: flex; flex-direction: column; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; overflow: hidden; }',
      '.dddm-attrRow { display: grid; grid-template-columns: minmax(70px, .9fr) minmax(55px, .8fr) minmax(0, 2fr); gap: 8px; align-items: baseline; padding: 4px 8px; border-top: 1px solid var(--dsw-alias-border-l1); font-size: 11.5px; line-height: 1.35; }',
      '.dddm-attrRow:first-child { border-top: 0; }',
      '.dddm-attrName { color: var(--dsw-alias-label-primary); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; overflow-wrap: anywhere; }',
      '.dddm-attrType { color: var(--dsw-alias-state-business-primary); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10.5px; overflow-wrap: anywhere; }',
      '.dddm-attrDesc { color: var(--dsw-alias-label-tertiary); font-size: 11px; }',
      '.dddm-attrReq { color: var(--dsw-alias-state-error-primary); }',
      '.dddm-objGrid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 6px; }',
      '.dddm-objBlock { border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; padding: 7px 9px; background: var(--dsw-alias-bg-base); }',
      '.dddm-objBlock[data-root="true"] { border-color: var(--dsw-alias-state-business-primary); }',
      '.dddm-objHead { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }',
      '.dddm-objName { font-size: 13px; font-weight: 500; }',
      '.dddm-identity { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin: 3px 0; font-size: 11px; color: var(--dsw-alias-label-tertiary); }',
      '.dddm-attrHead { font-size: 10px; color: var(--dsw-alias-label-tertiary); margin: 4px 0 2px; }',
      '.dddm-termGrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 6px; }',
      '.dddm-termCard { border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; padding: 8px 10px; background: var(--dsw-alias-bg-layer-1); }',
      '.dddm-termTop { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }',
      '.dddm-termName { font-size: 14px; font-weight: 500; }',
      '.dddm-termDef { margin: 3px 0 0; font-size: 12px; line-height: 1.5; color: var(--dsw-alias-label-secondary); }',
      '.dddm-termMeta { display: flex; flex-wrap: wrap; gap: 4px 10px; margin-top: 3px; font-size: 11px; color: var(--dsw-alias-label-tertiary); }',
      '.dddm-chip { display: inline-flex; align-items: center; padding: 1px 6px; border-radius: 5px; background: color-mix(in srgb, var(--dsw-alias-label-tertiary) 12%, transparent); font-size: 10px; line-height: 1.5; }',
      '.dddm-ruleGrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 6px; }',
      '.dddm-ruleCard { border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; padding: 8px 10px; background: var(--dsw-alias-bg-layer-1); }',
      '.dddm-ruleTop { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }',
      '.dddm-ruleStatement { margin: 3px 0; font-size: 12px; line-height: 1.5; color: var(--dsw-alias-label-primary); }',
      '.dddm-searchInput { font: inherit; font-size: 12px; color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px; padding: 6px 10px; width: 230px; max-width: 100%; }',
      '.dddm-detailSearch { font: inherit; font-size: 12px; color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l2); border-radius: 7px; padding: 4px 8px; width: 160px; max-width: 100%; }',
      '.dddm-searchInput:focus-visible, .dddm-detailSearch:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 2px; }',
      '.dddm-searchPanel { border: 1px solid var(--dsw-alias-border-l2); border-radius: 10px; padding: 6px 8px; background: var(--dsw-alias-bg-layer-1); display: flex; flex-direction: column; gap: 6px; }',
      '.dddm-searchPanelHead { display: flex; align-items: center; gap: 8px; color: var(--dsw-alias-label-tertiary); font-size: 12px; }',
      '.dddm-searchList { display: flex; flex-direction: column; max-height: 360px; overflow: auto; }',
      '.dddm-searchRow { display: grid; grid-template-columns: max-content minmax(0, 1fr) max-content; gap: 2px 8px; align-items: baseline; width: 100%; text-align: left; border: 0; border-radius: 6px; background: transparent; color: inherit; font: inherit; padding: 4px 6px; cursor: pointer; }',
      '.dddm-searchRow:hover { background: var(--dsw-alias-interactive-bg-hover); }',
      '.dddm-searchKind { font-size: 10px; color: var(--dsw-alias-label-tertiary); min-width: 48px; }',
      '.dddm-searchTitle { font-size: 12px; color: var(--dsw-alias-label-primary); font-weight: 500; }',
      '.dddm-searchCtx { font-size: 10px; color: var(--dsw-alias-label-tertiary); }',
      '.dddm-searchDetail { grid-column: 2 / 4; font-size: 11px; color: var(--dsw-alias-label-tertiary); }',
      '.dddm-evidenceList { display: inline-flex; flex-wrap: wrap; gap: 3px 8px; }',
      '.dddm-evidence { padding: 0; border: 0; background: transparent; font: inherit; color: var(--dsw-alias-state-business-primary); text-decoration: underline; text-underline-offset: 2px; cursor: pointer; text-align: left; font-size: 11.5px; }',
      '.dddm-evidencePreview { border: 1px solid var(--dsw-alias-border-l2); border-radius: 10px; padding: 8px 10px; background: var(--dsw-alias-bg-layer-1); }',
      '.dddm-evidencePreviewHead { display: flex; justify-content: space-between; align-items: center; gap: 10px; font-size: 12px; color: var(--dsw-alias-label-tertiary); margin-bottom: 4px; }',
      '.dddm-codeBlock { margin: 0; padding: 8px 10px; background: var(--dsw-alias-bg-base); border: 1px solid var(--dsw-alias-border-l1); border-radius: 6px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11.5px; line-height: 1.5; overflow: auto; max-height: 300px; white-space: pre; }',
      '.dddm-chipBtn { border: 0; cursor: pointer; font: inherit; color: inherit; }',
      '.dddm-refChip { border: 0; background: transparent; padding: 0 2px; margin-right: 2px; font: inherit; font-size: 12px; color: var(--dsw-alias-state-business-primary); cursor: pointer; text-decoration: underline; text-decoration-style: dotted; text-underline-offset: 2px; }',
      '.dddm-refChip:hover { text-decoration-style: solid; }',
      '.dddm-flash { outline: 2px solid var(--dsw-alias-state-business-primary); outline-offset: 3px; border-radius: 8px; }',
      '.dddm-mapNode[data-changed="true"] .dddm-mapBox { stroke-dasharray: 4 2; }',
      '.dddm-mapChangeBadge circle { fill: var(--dsw-alias-state-business-primary); stroke: var(--dsw-alias-bg-layer-1); stroke-width: 1.5; }',
      '.dddm-mapChangeBadge text { fill: var(--dsw-alias-bg-base); font-size: 10px; font-weight: 500; }',
      '.dddm-viewSwitch { display: inline-flex; gap: 2px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px; padding: 2px; margin-top: 5px; }',
      '.dddm-viewTab { border: 0; border-radius: 5px; background: transparent; padding: 3px 8px; font: inherit; font-size: 11px; color: var(--dsw-alias-label-tertiary); cursor: pointer; }',
      '.dddm-viewTab[data-active="true"] { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }',
      '.dddm-diffView { display: flex; flex-direction: column; gap: 10px; }',
      '.dddm-diffHead { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: 10px; }',
      '.dddm-diffHead h2 { margin: 0; }',
      '.dddm-diffCheck { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; color: var(--dsw-alias-label-tertiary); font-size: 12px; }',
      '.dddm-diffStat[data-kind="added"] .dddm-statValue { color: var(--dsw-alias-state-success-primary); }',
      '.dddm-diffStat[data-kind="modified"] .dddm-statValue { color: var(--dsw-alias-state-business-primary); }',
      '.dddm-diffStat[data-kind="removed"] .dddm-statValue { color: var(--dsw-alias-state-error-primary); }',
      '.dddm-diffStat[data-kind="impact"] .dddm-statValue { color: var(--dsw-alias-state-warn-primary); }',
      '.dddm-diffGrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 6px; }',
      '.dddm-diffChange { display: flex; flex-direction: column; align-items: stretch; gap: 4px; text-align: left; padding: 7px 9px; border: 1px solid var(--dsw-alias-border-l1); border-left: 3px solid var(--dsw-alias-border-l2); border-radius: 8px; background: var(--dsw-alias-bg-layer-1); color: inherit; font: inherit; cursor: pointer; }',
      '.dddm-diffChange:hover { background: var(--dsw-alias-interactive-bg-hover); }',
      '.dddm-diffChange[data-action="added"] { border-left-color: var(--dsw-alias-state-success-primary); }',
      '.dddm-diffChange[data-action="modified"] { border-left-color: var(--dsw-alias-state-business-primary); }',
      '.dddm-diffChange[data-action="removed"] { border-left-color: var(--dsw-alias-state-error-primary); }',
      '.dddm-diffChangeHead { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; }',
      '.dddm-diffName { font-size: 12px; font-weight: 500; color: var(--dsw-alias-label-primary); }',
      '.dddm-diffCtx { margin-left: auto; font-size: 10px; color: var(--dsw-alias-label-tertiary); }',
      '.dddm-diffFields { font-size: 10.5px; color: var(--dsw-alias-label-tertiary); overflow-wrap: anywhere; }',
      '.dddm-impactList { display: flex; flex-direction: column; gap: 2px; }',
      '.dddm-impactRow { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px; border: 0; border-radius: 6px; background: transparent; color: inherit; font: inherit; padding: 3px 6px; text-align: left; cursor: pointer; }',
      '.dddm-impactRow:hover { background: var(--dsw-alias-interactive-bg-hover); }',
      '.dddm-impactName { font-size: 12px; color: var(--dsw-alias-label-primary); }',
      '.dddm-impactVia { margin-left: auto; font-size: 10px; color: var(--dsw-alias-label-tertiary); }',
      '.dddm-checkList { display: flex; flex-direction: column; gap: 4px; }',
      '.dddm-checkItem { border-left: 3px solid var(--dsw-alias-border-l2); padding: 4px 8px; border-radius: 4px; background: var(--dsw-alias-bg-layer-1); font-size: 12px; }',
      '.dddm-checkItem[data-level="error"] { border-left-color: var(--dsw-alias-state-error-primary); }',
      '.dddm-checkItem[data-level="warn"] { border-left-color: var(--dsw-alias-state-warn-primary); }',
      '.dddm-checkItem[data-level="ok"] { border-left-color: var(--dsw-alias-state-success-primary); }',
      '.dddm-checkItem[data-level="info"] { border-left-color: var(--dsw-alias-border-l3); }',
      '.dddm-filterBar { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--dsw-alias-label-tertiary); }',
      '.dddm-commitRow { font-size: 11px; line-height: 1.7; color: var(--dsw-alias-label-secondary); }',
      '.dddm-diffCompare { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; padding: 8px 12px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-layer-1); }',
      '.dddm-diffEndpoint { display: flex; align-items: baseline; gap: 6px; }',
      '.dddm-diffEndpointLabel { color: var(--dsw-alias-label-tertiary); font-size: 10px; }',
      '.dddm-diffEndpoint strong { font-size: 14px; font-weight: 500; }',
      '.dddm-diffArrow { color: var(--dsw-alias-label-tertiary); font-size: 16px; }',
      '.dddm-diffFacts { margin-left: auto; display: flex; flex-wrap: wrap; gap: 4px 12px; color: var(--dsw-alias-label-tertiary); font-size: 11px; }',
      '.dddm-diffStat[data-kind="pending"] .dddm-statValue { color: var(--dsw-alias-state-warn-primary); }',
      '.dddm-diffBar { display: flex; height: 5px; border-radius: 999px; overflow: hidden; background: var(--dsw-alias-border-l1); }',
      '.dddm-diffBarSeg { min-width: 4px; height: 100%; }',
      '.dddm-diffBarSeg[data-kind="added"] { background: var(--dsw-alias-state-success-primary); }',
      '.dddm-diffBarSeg[data-kind="modified"] { background: var(--dsw-alias-state-business-primary); }',
      '.dddm-diffBarSeg[data-kind="removed"] { background: var(--dsw-alias-state-error-primary); }',
      '.dddm-diffGroup { margin-bottom: 8px; }',
      '.dddm-diffGroupHead { display: flex; align-items: center; gap: 6px; margin: 4px 0; }',
      '.dddm-diffGroupTitle { font-size: 12px; font-weight: 500; color: var(--dsw-alias-label-secondary); }',
      '.dddm-diffGroupCount { display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 16px; padding: 0 5px; border-radius: 999px; background: color-mix(in srgb, var(--dsw-alias-label-tertiary) 14%, transparent); color: var(--dsw-alias-label-tertiary); font-size: 10px; }',
      '.dddm-diffFieldList { display: flex; flex-direction: column; gap: 2px; }',
      '.dddm-diffFieldLine { display: grid; grid-template-columns: max-content minmax(0, 1fr) auto minmax(0, 1fr); gap: 6px; align-items: baseline; font-size: 10.5px; color: var(--dsw-alias-label-secondary); }',
      '.dddm-diffFieldName { color: var(--dsw-alias-label-tertiary); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }',
      '.dddm-diffFieldBefore { color: var(--dsw-alias-label-tertiary); text-decoration: line-through; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
      '.dddm-diffFieldArrow { color: var(--dsw-alias-label-tertiary); }',
      '.dddm-diffFieldAfter { color: var(--dsw-alias-label-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
      '.dddm-impactGrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 6px; }',
      '.dddm-impactCard { border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; padding: 6px 8px; background: var(--dsw-alias-bg-layer-1); }',
      '.dddm-impactCardHead { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; }',
      '.dddm-impactKind { font-size: 11px; color: var(--dsw-alias-label-tertiary); }',
      '.dddm-impactCount { display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 16px; padding: 0 5px; border-radius: 999px; background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 18%, transparent); color: var(--dsw-alias-state-warn-label); font-size: 10px; }',
      '.dddm-impactChips { display: flex; flex-wrap: wrap; gap: 4px; }',
      '.dddm-impactChip { border: 1px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-base); border-radius: 5px; padding: 2px 6px; font-size: 11px; color: var(--dsw-alias-label-secondary); cursor: pointer; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
      '.dddm-impactChip:hover { border-color: var(--dsw-alias-state-business-primary); color: var(--dsw-alias-label-primary); }',
      '.dddm-checkItem { display: flex; align-items: flex-start; gap: 7px; }',
      '.dddm-checkIcon { display: inline-flex; align-items: center; justify-content: center; flex: 0 0 16px; width: 16px; height: 16px; border-radius: 50%; font-size: 10px; line-height: 1; background: var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary); }',
      '.dddm-checkItem[data-level="ok"] .dddm-checkIcon { background: var(--dsw-alias-state-success-tertiary); color: var(--dsw-alias-state-success-primary); }',
      '.dddm-checkItem[data-level="warn"] .dddm-checkIcon { background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 18%, transparent); color: var(--dsw-alias-state-warn-label); }',
      '.dddm-checkItem[data-level="error"] .dddm-checkIcon { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 15%, transparent); color: var(--dsw-alias-state-error-primary); }',
      '.dddm-relLegend { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin: 2px 0 0; }',
      '.dddm-relLegendStep { display: inline-flex; align-items: center; border: 1px solid var(--dsw-alias-border-l2); border-radius: 999px; padding: 2px 8px; font-size: 11px; color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-layer-1); }',
      '.dddm-relLegendStep[data-kind="aggregate"] { border-color: var(--dsw-alias-state-business-primary); color: var(--dsw-alias-state-business-primary); }',
      '.dddm-relLegendStep[data-kind="event"] { border-color: var(--dsw-alias-state-success-primary); color: var(--dsw-alias-state-success-primary); }',
      '.dddm-relLegendStep[data-kind="policy"] { border-color: var(--dsw-alias-state-warn-primary); color: var(--dsw-alias-state-warn-label); }',
      '.dddm-relLegendArrow { color: var(--dsw-alias-label-tertiary); font-size: 12px; }',
      '.dddm-laneCard { border: 1px solid var(--dsw-alias-border-l2); border-radius: 12px; padding: 10px 12px; background: var(--dsw-alias-bg-layer-1); margin-top: 8px; }',
      '.dddm-flowGrid { display: grid; grid-template-columns: minmax(0, 1fr) 22px minmax(190px, .9fr) 22px minmax(0, 1fr); align-items: stretch; gap: 4px; }',
      '.dddm-flowCol { display: flex; flex-direction: column; gap: 4px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; padding: 6px 8px; background: var(--dsw-alias-bg-base); min-width: 0; }',
      '.dddm-flowHead { display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-tertiary); font-size: 10px; }',
      '.dddm-flowCount { display: inline-flex; align-items: center; justify-content: center; min-width: 16px; height: 14px; padding: 0 4px; border-radius: 999px; background: color-mix(in srgb, var(--dsw-alias-label-tertiary) 14%, transparent); font-size: 9px; }',
      '.dddm-flowArrow { display: flex; align-items: center; justify-content: center; color: var(--dsw-alias-label-tertiary); font-size: 18px; }',
      '.dddm-flowItem { display: flex; flex-direction: column; gap: 1px; padding: 3px 6px; border-radius: 5px; background: color-mix(in srgb, var(--dsw-alias-label-tertiary) 8%, transparent); font-size: 11px; color: var(--dsw-alias-label-primary); }',
      '.dddm-flowItemName { font-size: 11.5px; font-weight: 500; overflow-wrap: anywhere; }',
      '.dddm-flowItemMeta { font-size: 9.5px; color: var(--dsw-alias-label-tertiary); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; overflow-wrap: anywhere; }',
      '.dddm-flowAgg { display: flex; flex-direction: column; align-items: center; text-align: center; justify-content: center; gap: 3px; border: 1px solid var(--dsw-alias-state-business-primary); border-radius: 10px; padding: 8px 10px; background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 4%, var(--dsw-alias-bg-base)); }',
      '.dddm-flowLabel { font-size: 10px; color: var(--dsw-alias-label-tertiary); }',
      '.dddm-flowAggName { border: 0; background: transparent; padding: 0; font: inherit; font-weight: 500; font-size: 14px; color: var(--dsw-alias-label-primary); cursor: pointer; }',
      '.dddm-flowAggName:hover { text-decoration: underline; }',
      '.dddm-flowDesc { margin: 0; font-size: 10.5px; line-height: 1.45; color: var(--dsw-alias-label-tertiary); display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }',
      '.dddm-policyBoard { margin-top: 8px; border-top: 1px dashed var(--dsw-alias-border-l2); padding-top: 6px; display: flex; flex-direction: column; gap: 4px; }',
      '.dddm-policyBoardLabel { font-size: 10px; color: var(--dsw-alias-label-tertiary); }',
      '.dddm-policyRow { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; font-size: 11px; padding: 2px 0; }',
      '.dddm-policyWhen, .dddm-policyThen { padding: 1px 6px; border-radius: 5px; background: color-mix(in srgb, var(--dsw-alias-label-tertiary) 10%, transparent); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 10.5px; color: var(--dsw-alias-label-secondary); }',
      '.dddm-policyName { font-size: 11px; color: var(--dsw-alias-label-secondary); }',
      '.dddm-policyArrow { color: var(--dsw-alias-label-tertiary); }',
      '.dddm-policyCondition { color: var(--dsw-alias-label-tertiary); font-size: 10px; }',
      '.dddm-laneOrphan { border-style: dashed; border-color: var(--dsw-alias-state-warn-primary); }',
      '.dddm-orphanHead { display: flex; align-items: center; gap: 6px; margin-bottom: 6px; }',
      '.dddm-orphanGrid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }',
      '.dddm-orphanList { display: flex; flex-direction: column; gap: 4px; }',
      '@media (max-width: 900px) { .dddm-flowGrid { grid-template-columns: 1fr; } .dddm-flowArrow { display: none; } .dddm-orphanGrid { grid-template-columns: 1fr; } }',
    ].join('\n')

    function subdomainLabel(t, value) {
      if (value === 'core') return t('subcore')
      if (value === 'supporting') return t('subsupporting')
      if (value === 'generic') return t('subgeneric')
      return t('subunknown')
    }

    function evidenceText(ev) {
      if (typeof ev === 'string') return ev
      if (!ev || typeof ev !== 'object') return ''
      var s = String(ev.path || '')
      if (ev.line) s += ':' + ev.line
      if (ev.symbol) s += ' · ' + ev.symbol
      if (ev.note) s += ' · ' + ev.note
      return s
    }

    function evidenceNode(list, t) {
      const entries = (Array.isArray(list) ? list : []).map(function (ev) {
        if (typeof ev === 'string') {
          const cut = ev.lastIndexOf(':')
          const ln = cut > 0 ? Number(ev.slice(cut + 1)) : 0
          if (ln > 0 && String(ln) === ev.slice(cut + 1)) return { text: ev, path: ev.slice(0, cut), line: ln, note: '' }
          return { text: ev, path: ev, line: 1, note: '' }
        }
        if (!ev || typeof ev !== 'object' || !ev.path) return null
        return { text: evidenceText(ev), path: ev.path, line: ev.line || 1, note: ev.note || '' }
      }).filter(Boolean)
      if (!entries.length) return h('span', { className: 'dddm-note' }, t('noEvidence'))
      return h('span', { className: 'dddm-evidenceList' }, entries.map(function (ev, i) {
        return h('button', {
          key: i, type: 'button', className: 'dddm-evidence', title: ev.note || ev.path,
          'data-evidence-path': ev.path, 'data-evidence-line': ev.line, 'aria-label': ev.text,
        }, ev.text)
      }))
    }

    function attrText(attrs, t) {
      const list = Array.isArray(attrs) ? attrs : []
      if (!list.length) return t('noData')
      return list.map(function (a) {
        if (typeof a === 'string') return a
        if (!a || typeof a !== 'object') return ''
        return (a.name || a.field || '') + (a.type ? ':' + a.type : '') + (a.required === true ? '!' : '')
      }).filter(Boolean).join('  ·  ')
    }

    function AttributeList(props) {
      const t = props.t
      const list = toArray(props.attrs)
      if (!list.length) return h('span', { className: 'dddm-note' }, t('noData'))
      return h('div', { className: 'dddm-attrList' }, list.map(function (a, i) {
        if (typeof a === 'string') return h('div', { key: i, className: 'dddm-attrRow' }, h('span', { className: 'dddm-attrName' }, a))
        return h('div', { key: i, className: 'dddm-attrRow' },
          h('span', { className: 'dddm-attrName' }, a.name || a.field || '—', a.required === true ? h('span', { className: 'dddm-attrReq' }, ' *') : null),
          h('span', { className: 'dddm-attrType' }, a.type || '—'),
          h('span', { className: 'dddm-attrDesc' }, a.description || ''),
        )
      }))
    }

    function EntityBlock(props) {
      const e = props.entity
      const t = props.t
      return h('div', { className: 'dddm-objBlock', 'data-root': props.root === true ? 'true' : undefined },
        h('div', { className: 'dddm-objHead' },
          h('span', { className: 'dddm-objName' }, e.name || e.id),
          h('span', { className: 'dddm-code' }, e.id),
          props.root === true ? h('span', { className: 'dddm-badge' }, t('fieldRoot')) : null,
        ),
        toArray(e.identity).length ? h('div', { className: 'dddm-identity' },
          h('span', null, t('fieldIdentity') + ': '),
          toArray(e.identity).map(function (v, i) { return h('span', { key: i, className: 'dddm-chip' }, v) }),
        ) : null,
        e.description ? h('p', { className: 'dddm-desc' }, e.description) : null,
        h('div', { className: 'dddm-attrHead' }, t('fieldAttributes')),
        h(AttributeList, { attrs: e.attributes, t: t }),
      )
    }

    function CoverageItem(props) {
      const total = Number(props.total) || 0
      const hit = Number(props.hit) || 0
      const pct = total > 0 ? Math.round((hit / total) * 100) : 0
      return h('span', { className: 'dddm-covItem', title: props.label + ' · ' + pct + '%' },
        h('span', null, props.label),
        h('span', { className: 'dddm-meter' },
          h('span', { className: 'dddm-meterFill', 'data-level': pct >= 80 ? 'high' : pct >= 50 ? 'mid' : 'low', style: { width: pct + '%' } }),
        ),
        h('span', { className: 'dddm-covValue' }, hit + '/' + total),
      )
    }

    function StatCard(props) {
      return h('div', { className: 'dddm-stat' },
        h('div', { className: 'dddm-statValue' }, String(props.value ?? 0)),
        h('div', { className: 'dddm-statLabel' }, props.label),
      )
    }

    function Table(props) {
      var rows = toArray(props.rows)
      if (!rows.length) return h('div', { className: 'dddm-empty' }, props.empty || '')
      return h('div', { className: 'dddm-tableWrap' },
        h('table', { className: 'dddm-table' },
          h('thead', null, h('tr', null, toArray(props.columns).map(function (col, i) {
            return h('th', { key: i }, col.label)
          }))),
          h('tbody', null, rows.map(function (row, ri) {
            return h('tr', { key: ri }, toArray(props.columns).map(function (col, ci) {
              var value = typeof col.value === 'function' ? col.value(row) : row[col.key]
              return h('td', { key: ci }, value === null || value === undefined || value === '' ? tNoData(props.t) : value)
            }))
          })),
        ),
      )
    }

    function tNoData(t) { return t('noData') }

    function StateMachineDiagram(props) {
      const t = props.t
      const sm = props.sm || {}
      const raw = toArray(sm.states)
      const states = []
      for (let i = 0; i < raw.length; i++) {
        const st = raw[i]
        if (typeof st === 'string') states.push({ id: st, name: st })
        else states.push({ id: String(st.id || ('state-' + i)), name: String(st.name || st.id || ('state-' + i)) })
      }
      if (!states.length) return null
      const ids = new Set(states.map(function (s) { return s.id }))
      const trs = toArray(sm.transitions).filter(function (x) { return ids.has(x.from) && ids.has(x.to) })
      const level = new Map()
      if (ids.has(sm.initialState)) level.set(sm.initialState, 0)
      else level.set(states[0].id, 0)
      let changed = true
      while (changed) {
        changed = false
        for (const tr of trs) {
          if (level.has(tr.from) && !level.has(tr.to)) { level.set(tr.to, level.get(tr.from) + 1); changed = true }
        }
      }
      let max0 = 0
      for (const v of level.values()) if (v > max0) max0 = v
      for (const st of states) if (!level.has(st.id)) { max0 += 1; level.set(st.id, max0) }
      const groups = {}
      for (const st of states) { const l = level.get(st.id); if (!groups[l]) groups[l] = []; groups[l].push(st) }
      const lvKeys = Object.keys(groups).map(Number).sort(function (a, b) { return a - b })
      const nw = 116, nh = 26, gx = 38, gy = 10, pad = 8
      let maxg = 1
      for (const k of lvKeys) if (groups[k].length > maxg) maxg = groups[k].length
      const hgt = pad * 2 + maxg * nh + (maxg - 1) * gy
      const wid = pad * 2 + lvKeys.length * nw + Math.max(0, lvKeys.length - 1) * gx
      const pos = {}
      for (let li = 0; li < lvKeys.length; li++) {
        const grp = groups[lvKeys[li]]
        const colH = grp.length * nh + (grp.length - 1) * gy
        for (let i = 0; i < grp.length; i++) pos[grp[i].id] = { x: pad + li * (nw + gx), y: pad + (hgt - colH) / 2 + i * (nh + gy) }
      }
      const edges = trs.map(function (tr, i) {
        const a = pos[tr.from], b = pos[tr.to]
        if (!a || !b) return null
        const la = level.get(tr.from), lb = level.get(tr.to)
        let d
        if (lb > la) {
          const x1 = a.x + nw, y1 = a.y + nh / 2, x2 = b.x, y2 = b.y + nh / 2
          const mid = (x1 + x2) / 2
          d = 'M' + x1 + ' ' + y1 + ' C' + mid + ' ' + y1 + ' ' + mid + ' ' + y2 + ' ' + x2 + ' ' + y2
        } else {
          const x1 = a.x + nw / 2, y1 = a.y + nh, x2 = b.x + nw / 2, y2 = b.y + nh
          const dip = 28 + Math.min(40, Math.abs(la - lb) * 12)
          d = 'M' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + (y1 + dip) + ', ' + x2 + ' ' + (y2 + dip) + ', ' + x2 + ' ' + y2
        }
        return h('path', { key: 'e' + i, d: d, className: 'dddm-smEdge', markerEnd: 'url(#dddm-sm-arrow)' },
          h('title', null, tr.from + ' → ' + tr.to + (tr.on ? ' · ' + tr.on : '') + (tr.guard ? ' · ' + tr.guard : '')),
        )
      })
      const nodes = states.map(function (st) {
        const p = pos[st.id]
        const initial = st.id === sm.initialState
        const terminal = toArray(sm.terminalStates).indexOf(st.id) >= 0
        const nm = st.name || st.id
        return h('g', { key: st.id, className: 'dddm-smNode', 'data-initial': initial ? 'true' : undefined, 'data-terminal': terminal ? 'true' : undefined, transform: 'translate(' + p.x + ' ' + p.y + ')' },
          h('title', null, nm + (initial ? ' · initial' : '') + (terminal ? ' · terminal' : '')),
          h('rect', { className: 'dddm-smBox', width: nw, height: nh, rx: 13 }),
          h('text', { className: 'dddm-smText', x: nw / 2, y: nh / 2 + 4, textAnchor: 'middle' }, nm.length > 12 ? nm.slice(0, 11) + '…' : nm),
          initial ? h('circle', { className: 'dddm-smDot', cx: 6, cy: nh / 2, r: 2.5 }) : null,
        )
      })
      return h('div', { className: 'dddm-smWrap' },
        h('svg', { className: 'dddm-smSvg', viewBox: '0 0 ' + wid + ' ' + hgt, role: 'img', 'aria-label': (sm.name || sm.id || 'state machine') + ' · ' + t('states') },
          h('defs', null, h('marker', { id: 'dddm-sm-arrow', markerWidth: 7, markerHeight: 7, refX: 6.5, refY: 3.5, orient: 'auto', markerUnits: 'strokeWidth' },
            h('path', { d: 'M0 0L7 3.5L0 7Z', className: 'dddm-smArrowHead' }),
          )),
          edges, nodes,
        ),
      )
    }

    function ContextMapGraph(props) {
      const contexts = toArray(props.contexts)
      const rels = toArray(props.relationships)
      const t = props.t
      const changeCounts = props.changeCounts || null
      if (!contexts.length || !rels.length) return null
      const vw = 960
      const vh = 300
      const cx = vw / 2
      const cy = vh / 2
      const count = contexts.length
      const rx = count > 1 ? Math.min(360, 150 + count * 42) : 0
      const ry = count > 4 ? 100 : 80
      const nw = 168
      const nh = 44
      const index = {}
      contexts.forEach(function (c, i) { index[c.id] = i })
      const pts = contexts.map(function (c, i) {
        const ang = -Math.PI / 2 + (i * 2 * Math.PI) / count
        return { x: cx + Math.cos(ang) * rx, y: cy + Math.sin(ang) * ry }
      })
      function boundary(a, b) {
        const dx = b.x - a.x
        const dy = b.y - a.y
        const denom = Math.max(Math.abs(dx) / (nw / 2 + 4), Math.abs(dy) / (nh / 2 + 4))
        const f = denom > 0 ? 1 / denom : 0
        return { x: a.x + dx * f, y: a.y + dy * f }
      }
      return h('div', { className: 'dddm-mapWrap' },
        h('svg', { className: 'dddm-map', viewBox: '0 0 ' + vw + ' ' + vh, role: 'group', 'aria-label': t('contextMap') },
          h('defs', null,
            h('marker', { id: 'dddm-map-arrow', markerWidth: 7, markerHeight: 7, refX: 6.5, refY: 3.5, orient: 'auto', markerUnits: 'strokeWidth' },
              h('path', { d: 'M0 0L7 3.5L0 7Z', className: 'dddm-mapArrowHead' }),
            ),
          ),
          rels.map(function (r, i) {
            const ai = index[r.from]
            const bi = index[r.to]
            if (ai === undefined || bi === undefined) return null
            const a = pts[ai]
            const b = pts[bi]
            const p1 = boundary(a, b)
            const p2 = boundary(b, a)
            const mx = (p1.x + p2.x) / 2
            const my = (p1.y + p2.y) / 2
            return h('g', { key: r.id || i },
              h('title', null, contextNameForMap(contexts, r.from) + ' → ' + contextNameForMap(contexts, r.to) + (r.pattern ? ' · ' + r.pattern : '')),
              h('line', { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, className: 'dddm-mapEdge', markerEnd: 'url(#dddm-map-arrow)' }),
              r.pattern ? h('text', { x: mx, y: my - 4, textAnchor: 'middle', className: 'dddm-mapEdgeLabel' }, r.pattern) : null,
            )
          }),
          contexts.map(function (c, i) {
            const p = pts[i]
            const nm = c.name || c.id
            const shortName = nm.length > 12 ? nm.slice(0, 11) + '…' : nm
            const sub = subdomainLabel(t, c.subdomain) + ' · ' + ((c.counts && c.counts.aggregate) || 0) + ' ' + t('countAggregate').toLowerCase()
            const changed = changeCounts && changeCounts[c.id] ? Number(changeCounts[c.id]) : 0
            return h('g', {
              key: c.id, className: 'dddm-mapNode', 'data-subdomain': c.subdomain || 'unknown',
              'data-active': c.id === props.activeId ? 'true' : undefined,
              'data-changed': changed ? 'true' : undefined,
              transform: 'translate(' + (p.x - nw / 2) + ' ' + (p.y - nh / 2) + ')',
              role: 'button', tabIndex: 0,
              'aria-label': nm + ' — ' + sub,
              onClick: function () { if (props.onSelect) props.onSelect(c.id) },
              onKeyDown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (props.onSelect) props.onSelect(c.id) } },
            },
              h('title', null, c.description ? nm + ' — ' + c.description : nm),
              h('rect', { className: 'dddm-mapBox', width: nw, height: nh, rx: 10 }),
              h('text', { className: 'dddm-mapName', x: nw / 2, y: 19, textAnchor: 'middle' }, shortName),
              h('text', { className: 'dddm-mapSub', x: nw / 2, y: 34, textAnchor: 'middle' }, sub),
              changed ? h('g', { className: 'dddm-mapChangeBadge' }, h('circle', { cx: nw - 3, cy: 3, r: 9 }), h('text', { x: nw - 3, y: 6.5, textAnchor: 'middle' }, String(changed))) : null,
            )
          }),
        ),
      )
    }

    function contextNameForMap(contexts, id) {
      const c = contexts.find(function (x) { return x.id === id })
      return c ? (c.name || c.id) : id
    }

    function ContextDetail(props) {
      const c = props.context
      const doc = props.doc || {}
      const t = props.t
      const [tab, setTab] = useState('overview')
      const [search, setSearch] = useState('')
      const [focus, setFocus] = useState(null)
      useEffect(function () {
        setSearch('')
        var saved = ''
        try { saved = window.localStorage.getItem('dsh.dddModeler.tab.' + c.id) || '' } catch (e) {}
        if (saved && tabs.some(function (x) { return x[0] === saved })) setTab(saved)
        else setTab('overview')
      }, [c.id])
      useEffect(function () {
        if (!props.jump) return
        setSearch('')
        setTab(props.jump.tab)
        setFocus({ tab: props.jump.tab, id: props.jump.id || '', n: props.jump.n || Date.now() })
      }, [props.jump])
      const aggs = toArray(doc.aggregates)
      const ents = toArray(doc.entities)
      const vos = toArray(doc.valueObjects)
      const evs = toArray(doc.domainEvents)
      const cmds = toArray(doc.commands)
      const invs = toArray(doc.invariants)
      const sms = toArray(doc.stateMachines)
      const gl = toArray(doc.glossary)
      const services = toArray(doc.services)
      const policies = toArray(doc.policies)
      const repos = toArray(doc.repositories)
      const factories = toArray(doc.factories)
      const ucs = toArray(doc.useCases)
      const rms = toArray(doc.readModels)
      const ctxDecisions = toArray(props.decisions).filter(function (d) { return d.context === c.id })

      const tabs = [
        ['overview', t('overview'), null],
        ['glossary', t('glossary'), gl.length],
        ['aggregates', t('aggregates'), aggs.length],
        ['invariants', t('invariants'), invs.length],
        ['states', t('states'), sms.length],
        ['events', t('events'), evs.length + cmds.length + policies.length],
        ['other', t('other'), services.length + repos.length + factories.length + ucs.length + rms.length],
        ['decisions', t('decisions'), ctxDecisions.length],
      ]

      useEffect(function () {
        try { window.localStorage.setItem('dsh.dddModeler.tab.' + c.id, tab) } catch (e) {}
      }, [c.id, tab])

      useEffect(function () {
        if (!focus) return
        var timer = window.setTimeout(function () {
          var nodes = document.querySelectorAll('[data-focus-key]')
          for (var i = 0; i < nodes.length; i++) {
            if (nodes[i].getAttribute('data-focus-key') === focus.tab + ':' + focus.id) {
              if (nodes[i].scrollIntoView) nodes[i].scrollIntoView({ block: 'center' })
              var targetNode = nodes[i]
              targetNode.classList.add('dddm-flash')
              window.setTimeout(function () { targetNode.classList.remove('dddm-flash') }, 1200)
              break
            }
          }
        }, 80)
        return function () { window.clearTimeout(timer) }
      }, [focus, tab])

      var q = search.trim().toLowerCase()
      function matchItem(x) { if (!q) return true; try { return JSON.stringify(x || '').toLowerCase().indexOf(q) >= 0 } catch (e) { return false } }
      function goToRef(tabName, id) { setSearch(''); setTab(tabName); setFocus({ tab: tabName, id: id || '', n: Date.now() }) }
      function refButtons(ids, tabName) {
        return toArray(ids).map(function (id, i) {
          return h('button', { key: tabName + ':' + id + ':' + i, type: 'button', className: 'dddm-refChip', title: t('jumpHint') + ' · ' + id, onClick: function () { goToRef(tabName, id) } }, id)
        })
      }

      var body = null
      if (tab === 'overview') {
        body = h('div', null,
          h('p', { className: 'dddm-desc' }, c.description || t('noDescription')),
          h('div', { className: 'dddm-meta' },
            c.owner ? h('span', null, t('fieldOwner') + ': ' + c.owner) : null,
            c.status ? h('span', null, t('fieldStatus') + ': ' + c.status) : null,
            c.codeRoots && c.codeRoots.length ? h('span', null, t('fieldCodeRoots') + ': ' + c.codeRoots.join(', ')) : null,
            c.tags && c.tags.length ? h('span', null, t('fieldTags') + ': ' + c.tags.join(', ')) : null,
          ),
          h('div', { className: 'dddm-stats', style: { marginTop: '14px' } },
            ['glossary', 'aggregate', 'invariant', 'stateMachine', 'domainEvent', 'command'].map(function (k) {
              var value = (c.counts && c.counts[k]) || 0
              var labels = { glossary: t('countGlossary'), aggregate: t('countAggregate'), invariant: t('countInvariant'), stateMachine: t('countStateMachine'), domainEvent: t('countDomainEvent'), command: t('countCommand') }
              return h(StatCard, { key: k, value: value, label: labels[k] })
            }),
          ),
          c.evidence && c.evidence.length ? h('p', { className: 'dddm-note', style: { marginTop: '12px' } }, t('fieldEvidence') + ': ', evidenceNode(c.evidence, t)) : null,
          h('p', { className: 'dddm-note', style: { marginTop: '12px' } }, (c.counts && c.counts.aggregate) ? '' : t('emptyModelHint')),
        )
      } else if (tab === 'glossary') {
        var glView = gl.filter(matchItem)
        if (!glView.length) body = h('div', { className: 'dddm-empty' }, t('noGlossary'))
        else body = h('div', { className: 'dddm-termGrid' }, glView.map(function (x) {
          return h('div', { key: x.id || x.term, className: 'dddm-termCard', 'data-focus-key': 'glossary:' + (x.id || x.term) },
            h('div', { className: 'dddm-termTop' },
              h('span', { className: 'dddm-termName' }, x.term || x.id),
              h('span', { className: 'dddm-code' }, x.id),
              x.status ? h('span', { className: 'dddm-badge', 'data-kind': x.status === 'accepted' ? 'success' : x.status === 'proposed' ? 'warn' : undefined }, x.status) : null,
            ),
            h('p', { className: 'dddm-termDef' }, x.definition || '—'),
            (toArray(x.aliases).length || toArray(x.antiExamples).length) ? h('div', { className: 'dddm-termMeta' },
              toArray(x.aliases).length ? h('span', null, t('fieldAliases') + ': ' + toArray(x.aliases).join(' / ')) : null,
              toArray(x.antiExamples).length ? h('span', null, t('fieldAnti') + ': ' + toArray(x.antiExamples).join(' / ')) : null,
            ) : null,
            toArray(x.evidence).length ? h('div', { className: 'dddm-termMeta' }, t('fieldEvidence') + ': ', evidenceNode(x.evidence, t)) : null,
          )
        }))
      } else if (tab === 'aggregates') {
        var aggsView = aggs.filter(matchItem)
        if (!aggsView.length) body = h('div', { className: 'dddm-empty' }, t('noAggregates'))
        else body = h('div', null, aggsView.map(function (a) {
          var ownEnts = ents.filter(function (e) { return e.aggregate === a.id })
          var ownVos = vos.filter(function (v) { return v.aggregate === a.id })
          var root = ents.find(function (e) { return e.id === a.root }) || ents.find(function (e) { return e.aggregate === a.id && e.isRoot === true })
          var others = ownEnts.filter(function (e) { return !root || e.id !== root.id })
          return h('div', { key: a.id, className: 'dddm-card dddm-aggCard', 'data-focus-key': 'aggregates:' + a.id },
            h('div', { className: 'dddm-cardHead' },
              h('h3', null, a.name || a.id),
              h('span', { className: 'dddm-code' }, a.id),
              a.status ? h('span', { className: 'dddm-badge', 'data-kind': a.status === 'accepted' ? 'success' : undefined }, a.status) : null,
            ),
            a.description ? h('p', { className: 'dddm-desc' }, a.description) : null,
            root ? h('div', null,
              h('h4', null, t('fieldRoot')),
              h(EntityBlock, { entity: root, t: t, root: true }),
            ) : null,
            others.length ? h('div', null,
              h('h4', null, t('fieldEntities')),
              h('div', { className: 'dddm-objGrid' }, others.map(function (e) { return h(EntityBlock, { key: e.id, entity: e, t: t }) })),
            ) : null,
            ownVos.length ? h('div', null,
              h('h4', null, t('fieldValueObjects')),
              h('div', { className: 'dddm-objGrid' }, ownVos.map(function (v) { return h(EntityBlock, { key: v.id, entity: v, t: t }) })),
            ) : null,
            h('div', { className: 'dddm-kv' },
              a.invariants && a.invariants.length ? h('span', null, t('invariants') + ': ', refButtons(a.invariants, 'invariants')) : null,
              a.stateMachine ? h('span', null, t('countStateMachine') + ': ', refButtons([a.stateMachine], 'states')) : null,
              a.commands && a.commands.length ? h('span', null, t('countCommand') + ': ', refButtons(a.commands, 'events')) : null,
              a.events && a.events.length ? h('span', null, t('countDomainEvent') + ': ', refButtons(a.events, 'events')) : null,
              a.services && a.services.length ? h('span', null, t('countService') + ': ', refButtons(a.services, 'other')) : null,
              a.repository ? h('span', null, t('countRepository') + ': ', refButtons([a.repository], 'other')) : null,
            ),
          )
        }))
      } else if (tab === 'invariants') {
        var invsView = invs.filter(matchItem)
        if (!invsView.length) body = h('div', { className: 'dddm-empty' }, t('noInvariants'))
        else body = h('div', { className: 'dddm-ruleGrid' }, invsView.map(function (x) {
          return h('div', { key: x.id, className: 'dddm-ruleCard', 'data-focus-key': 'invariants:' + x.id },
            h('div', { className: 'dddm-ruleTop' },
              h('span', { className: 'dddm-code' }, x.id),
              x.severity ? h('span', { className: 'dddm-badge', 'data-kind': x.severity === 'must' ? 'warn' : undefined }, x.severity) : null,
              x.scope ? h('button', { type: 'button', className: 'dddm-chip dddm-chipBtn', title: t('jumpHint'), onClick: function () { goToRef('aggregates', x.scope) } }, x.scope) : null,
              h('span', { className: 'dddm-chip' }, x.ruleType || x.kind || 'invariant'),
              x.status ? h('span', { className: 'dddm-code' }, x.status) : null,
            ),
            h('p', { className: 'dddm-ruleStatement' }, x.statement || '—'),
            toArray(x.evidence).length ? h('div', { className: 'dddm-termMeta' }, t('fieldEvidence') + ': ', evidenceNode(x.evidence, t)) : null,
          )
        }))
      } else if (tab === 'states') {
        var smsView = sms.filter(matchItem)
        if (!smsView.length) body = h('div', { className: 'dddm-empty' }, t('noStates'))
        else body = h('div', null, smsView.map(function (sm) {
          var states = toArray(sm.states)
          return h('div', { key: sm.id, className: 'dddm-card', 'data-focus-key': 'states:' + sm.id },
            h('div', { className: 'dddm-cardHead' }, h('h3', null, sm.name || sm.id), h('span', { className: 'dddm-code' }, sm.id)),
            h('div', { className: 'dddm-kv' },
              sm.aggregate ? h('span', null, t('aggregates') + ': ', h('button', { type: 'button', className: 'dddm-refChip', title: t('jumpHint'), onClick: function () { goToRef('aggregates', sm.aggregate) } }, sm.aggregate)) : null,
              h('span', null, t('fieldInitial') + ': ' + (sm.initialState || t('noData'))),
              h('span', null, t('fieldTerminal') + ': ' + toArray(sm.terminalStates).join(', ')),
            ),
            h(StateMachineDiagram, { sm: sm, t: t }),
            toArray(sm.transitions).length ? h(Table, { t: t, rows: toArray(sm.transitions), columns: [
              { label: t('fieldFrom'), key: 'from' },
              { label: t('fieldTo'), key: 'to' },
              { label: t('fieldOn'), key: 'on' },
              { label: t('fieldGuard'), key: 'guard' },
              { label: t('fieldEffects'), value: function (x) { return toArray(x.effects).join(', ') } },
            ] }) : null,
          )
        }))
      } else if (tab === 'events') {
        var evsView = evs.filter(matchItem)
        var cmdsView = cmds.filter(matchItem)
        var policiesView = policies.filter(matchItem)
        var evOwner = {}
        var cmdOwner = {}
        for (const a of aggs) {
          for (const id of toArray(a.events)) if (!evOwner[id]) evOwner[id] = a.id
          for (const id of toArray(a.commands)) if (!cmdOwner[id]) cmdOwner[id] = a.id
        }
        function ownerOfEvent(e) { return e.aggregate || evOwner[e.id] || '' }
        function ownerOfCommand(c) { return c.aggregate || cmdOwner[c.id] || '' }
        var evById = {}
        var cmdById = {}
        for (const e of evs) evById[e.id] = e
        for (const c of cmds) cmdById[c.id] = c

        function flowCmd(c) {
          return h('span', { key: 'cmd:' + c.id, className: 'dddm-flowItem dddm-flowItemCmd', 'data-focus-key': 'events:' + c.id, title: c.description || c.id },
            h('span', { className: 'dddm-flowItemName' }, c.name || c.id),
            h('span', { className: 'dddm-flowItemMeta' }, c.id),
          )
        }
        function flowEvt(e) {
          return h('span', { key: 'evt:' + e.id, className: 'dddm-flowItem dddm-flowItemEvt', 'data-focus-key': 'events:' + e.id, title: e.description || e.id },
            h('span', { className: 'dddm-flowItemName' }, e.name || e.id),
            h('span', { className: 'dddm-flowItemMeta' }, e.id),
          )
        }
        function flowPolicy(p) {
          var whenLabel = evById[p.when] ? (evById[p.when].name || p.when) : p.when
          var thenLabel = cmdById[p.then] ? (cmdById[p.then].name || p.then) : p.then
          return h('div', { key: 'pol:' + p.id, className: 'dddm-policyRow', 'data-focus-key': 'events:' + p.id },
            h('span', { className: 'dddm-policyWhen', title: p.when || '' }, whenLabel || '—'),
            h('span', { className: 'dddm-policyArrow' }, '→'),
            h('span', { className: 'dddm-policyName', title: p.description || p.id }, p.name || p.id),
            h('span', { className: 'dddm-policyArrow' }, '→'),
            h('span', { className: 'dddm-policyThen', title: p.then || '' }, thenLabel || '—'),
            p.condition ? h('span', { className: 'dddm-policyCondition' }, '· ' + p.condition) : null,
          )
        }

        var lanePolicies = {}
        var lanes = aggs.map(function (a) {
          var laneCmds = cmdsView.filter(function (c) { return ownerOfCommand(c) === a.id })
          var laneEvs = evsView.filter(function (e) { return ownerOfEvent(e) === a.id })
          var lanePols = policiesView.filter(function (p) { return evOwner[p.when] === a.id || cmdOwner[p.then] === a.id })
          for (const p of lanePols) lanePolicies[p.id] = true
          return { agg: a, cmds: laneCmds, events: laneEvs, policies: lanePols }
        }).filter(function (l) { return l.cmds.length || l.events.length || l.policies.length })
        var unownedCmds = cmdsView.filter(function (c) { return !ownerOfCommand(c) })
        var unownedEvs = evsView.filter(function (e) { return !ownerOfEvent(e) })
        var unassignedPolicies = policiesView.filter(function (p) { return !lanePolicies[p.id] })
        var noFlowText = search.trim() ? t('searchNoResults') : t('noEvents')

        body = h('div', null,
          h('div', { className: 'dddm-relLegend' },
            h('span', { className: 'dddm-relLegendStep', 'data-kind': 'command' }, t('countCommand') + ' ' + cmdsView.length),
            h('span', { className: 'dddm-relLegendArrow' }, '→'),
            h('span', { className: 'dddm-relLegendStep', 'data-kind': 'aggregate' }, t('countAggregate') + ' ' + lanes.length),
            h('span', { className: 'dddm-relLegendArrow' }, '→'),
            h('span', { className: 'dddm-relLegendStep', 'data-kind': 'event' }, t('countDomainEvent') + ' ' + evsView.length),
            h('span', { className: 'dddm-relLegendArrow' }, '→'),
            h('span', { className: 'dddm-relLegendStep', 'data-kind': 'policy' }, t('countPolicy') + ' ' + policiesView.length),
          ),
          h('p', { className: 'dddm-note' }, t('eventFlowHint')),
          lanes.length ? lanes.map(function (l) {
            var a = l.agg
            return h('div', { key: a.id, className: 'dddm-laneCard' },
              h('div', { className: 'dddm-flowGrid' },
                h('div', { className: 'dddm-flowCol' },
                  h('div', { className: 'dddm-flowHead' }, h('span', null, t('countCommand')), h('span', { className: 'dddm-flowCount' }, l.cmds.length)),
                  l.cmds.length ? l.cmds.map(flowCmd) : h('span', { className: 'dddm-note' }, t('noData')),
                ),
                h('div', { className: 'dddm-flowArrow', 'aria-hidden': true }, '→'),
                h('div', { className: 'dddm-flowAgg' },
                  h('span', { className: 'dddm-flowLabel' }, t('countAggregate')),
                  h('button', { type: 'button', className: 'dddm-flowAggName', title: t('jumpHint'), onClick: function () { goToRef('aggregates', a.id) } }, a.name || a.id),
                  h('span', { className: 'dddm-code' }, a.id),
                  a.description ? h('p', { className: 'dddm-flowDesc' }, a.description) : null,
                ),
                h('div', { className: 'dddm-flowArrow', 'aria-hidden': true }, '→'),
                h('div', { className: 'dddm-flowCol' },
                  h('div', { className: 'dddm-flowHead' }, h('span', null, t('countDomainEvent')), h('span', { className: 'dddm-flowCount' }, l.events.length)),
                  l.events.length ? l.events.map(flowEvt) : h('span', { className: 'dddm-note' }, t('noData')),
                ),
              ),
              l.policies.length ? h('div', { className: 'dddm-policyBoard' },
                h('span', { className: 'dddm-policyBoardLabel' }, t('countPolicy') + ' ' + l.policies.length),
                l.policies.map(flowPolicy),
              ) : null,
            )
          }) : null,
          (unownedCmds.length || unownedEvs.length) ? h('div', { className: 'dddm-laneCard dddm-laneOrphan' },
            h('div', { className: 'dddm-orphanHead' },
              h('span', { className: 'dddm-badge', 'data-kind': 'warn' }, '!'),
              h('strong', null, t('unassignedAggregate')),
              h('span', { className: 'dddm-code' }, '' + (unownedCmds.length + unownedEvs.length)),
            ),
            h('div', { className: 'dddm-orphanGrid' },
              h('div', { className: 'dddm-orphanList' },
                h('div', { className: 'dddm-flowHead' }, t('countCommand') + ' ' + unownedCmds.length),
                unownedCmds.map(flowCmd),
              ),
              h('div', { className: 'dddm-orphanList' },
                h('div', { className: 'dddm-flowHead' }, t('countDomainEvent') + ' ' + unownedEvs.length),
                unownedEvs.map(flowEvt),
              ),
            ),
            h('p', { className: 'dddm-note' }, t('unassignedAggregateHint')),
          ) : null,
          unassignedPolicies.length ? h('div', { className: 'dddm-note' }, t('countPolicy') + ': ' + unassignedPolicies.map(function (p) { return p.name || p.id }).join(' / ')) : null,
          (!lanes.length && !unownedCmds.length && !unownedEvs.length) ? h('div', { className: 'dddm-empty' }, noFlowText) : null,
        )
      } else if (tab === 'other') {
        var servicesView = services.filter(matchItem)
        var reposView = repos.filter(matchItem)
        var factoriesView = factories.filter(matchItem)
        var ucsView = ucs.filter(matchItem)
        var rmsView = rms.filter(matchItem)
        body = h('div', null,
          h('h4', null, t('countService') + ' (' + servicesView.length + ')'),
          h(Table, { t: t, empty: t('noOther'), rows: servicesView, columns: [
            { label: t('fieldName'), value: function (e) { return e.name || e.id } },
            { label: t('fieldDescription'), key: 'description' },
            { label: t('fieldOperations'), value: function (e) { return toArray(e.operations).join(', ') } },
          ] }),
          h('h4', null, t('countRepository') + ' (' + reposView.length + ')'),
          h(Table, { t: t, empty: t('noOther'), rows: reposView, columns: [
            { label: t('fieldName'), value: function (e) { return e.name || e.id } },
            { label: t('aggregates'), key: 'aggregate' },
            { label: t('fieldMethods'), value: function (e) { return toArray(e.methods).join(', ') } },
          ] }),
          h('h4', null, t('countFactory') + ' (' + factoriesView.length + ')'),
          h(Table, { t: t, empty: t('noOther'), rows: factoriesView, columns: [
            { label: t('fieldName'), value: function (e) { return e.name || e.id } },
            { label: t('fieldCreates'), key: 'creates' },
            { label: t('fieldDescription'), key: 'description' },
          ] }),
          h('h4', null, t('countUseCase') + ' (' + ucsView.length + ')'),
          h(Table, { t: t, empty: t('noOther'), rows: ucsView, columns: [
            { label: t('fieldName'), value: function (e) { return e.name || e.id } },
            { label: t('fieldActor'), key: 'actor' },
            { label: t('fieldSteps'), value: function (e) { return toArray(e.steps).join(' → ') } },
            { label: t('fieldInvolves'), value: function (e) { return toArray(e.involves).join(', ') } },
          ] }),
          h('h4', null, t('countReadModel') + ' (' + rmsView.length + ')'),
          h(Table, { t: t, empty: t('noOther'), rows: rmsView, columns: [
            { label: t('fieldName'), value: function (e) { return e.name || e.id } },
            { label: t('fieldDescription'), key: 'description' },
          ] }),
        )
      } else if (tab === 'decisions') {
        var decView = ctxDecisions.filter(matchItem)
        if (!decView.length) body = h('div', { className: 'dddm-empty' }, t('noDecisions'))
        else body = h('div', { className: 'dddm-ruleGrid' }, decView.map(function (d) {
          return h('div', { key: d.id, className: 'dddm-ruleCard', 'data-focus-key': 'decisions:' + d.id },
            h('div', { className: 'dddm-ruleTop' },
              h('span', { className: 'dddm-termName' }, d.title || d.id),
              h('span', { className: 'dddm-code' }, d.id),
              d.status ? h('span', { className: 'dddm-badge', 'data-kind': d.status === 'accepted' ? 'success' : undefined }, d.status) : null,
              d.date ? h('span', { className: 'dddm-code' }, d.date) : null,
            ),
            h('p', { className: 'dddm-ruleStatement' }, d.decision || '—'),
            toArray(d.evidence).length ? h('div', { className: 'dddm-termMeta' }, t('fieldEvidence') + ': ', evidenceNode(d.evidence, t)) : null,
          )
        }))
      }

      return h('div', null,
        h('div', { className: 'dddm-meta' },
          h('span', { className: 'dddm-badge', 'data-kind': c.subdomain === 'supporting' ? 'success' : c.subdomain === 'generic' ? 'warn' : undefined }, subdomainLabel(t, c.subdomain)),
          c.owner ? h('span', null, t('fieldOwner') + ': ' + c.owner) : null,
          c.status ? h('span', null, t('fieldStatus') + ': ' + c.status) : null,
        ),
        h('div', { className: 'dddm-detailSticky' },
          h('div', { className: 'dddm-tabsRow' },
            h('div', { className: 'dddm-tabs', role: 'tablist' }, tabs.map(function (row) {
              return h('button', { key: row[0], type: 'button', role: 'tab', className: 'dddm-tab', 'data-active': tab === row[0] ? 'true' : undefined, 'aria-selected': tab === row[0], onClick: function () { setSearch(''); setFocus(null); setTab(row[0]) } },
                row[1], row[2] !== null ? h('span', { className: 'dddm-tabCount' }, String(row[2])) : null)
            })),
            h('input', { type: 'search', className: 'dddm-detailSearch', value: search, placeholder: t('filterPlaceholder'), 'aria-label': t('filterPlaceholder'), onChange: function (e) { setSearch(e.target.value) } }),
            toArray(props.contexts).length > 1 ? h('label', { className: 'dddm-contextSwitch' }, t('contexts') + ' ',
              h('select', { className: 'dddm-select', value: c.id, 'aria-label': t('contexts'), onChange: function (e) { if (props.onChooseContext) props.onChooseContext(e.target.value) } },
                toArray(props.contexts).map(function (x) { return h('option', { key: x.id, value: x.id }, x.name || x.id) }),
              )
            ) : null,
          ),
        ),
        h('div', { style: { paddingTop: '8px' } }, body),
      )
    }

    function diffKindLabel(t, kind) {
      const map = { context: 'countContexts', glossary: 'countGlossary', aggregate: 'countAggregate', invariant: 'countInvariant', stateMachine: 'countStateMachine', domainEvent: 'countDomainEvent', command: 'countCommand', policy: 'countPolicy', service: 'countService', repository: 'countRepository', factory: 'countFactory', useCase: 'countUseCase', readModel: 'countReadModel', entity: 'countEntity', valueObject: 'countValueObject', decision: 'decisions' }
      if (kind === 'relationship') return t('contextMap')
      return map[kind] ? t(map[kind]) : String(kind || '')
    }

    function diffTabForKind(kind) {
      const map = { context: 'overview', relationship: 'overview', glossary: 'glossary', aggregate: 'aggregates', invariant: 'invariants', stateMachine: 'states', domainEvent: 'events', command: 'events', policy: 'events', service: 'other', repository: 'other', factory: 'other', useCase: 'other', readModel: 'other', decision: 'decisions', entity: 'aggregates', valueObject: 'aggregates' }
      return map[kind] || 'overview'
    }

    function VersionDiffPanel(props) {
      const t = props.t
      const wid = props.wid
      const [status, setStatus] = useState(null)
      const [loadingStatus, setLoadingStatus] = useState(true)
      const [statusError, setStatusError] = useState('')
      const [tag, setTag] = useState('')
      const [includeWorktree, setIncludeWorktree] = useState(true)
      const [diff, setDiff] = useState(null)
      const [loadingDiff, setLoadingDiff] = useState(false)
      const [diffError, setDiffError] = useState('')
      const [tick, setTick] = useState(0)
      const [contextFilter, setContextFilter] = useState('')

      useEffect(function () {
        if (!wid) return
        var alive = true
        setLoadingStatus(true)
        setStatusError('')
        setStatus(null)
        setTag('')
        setDiff(null)
        fetch(API + '/git-status?workspaceId=' + encodeURIComponent(wid)).then(function (r) { return r.json() }).then(function (data) {
          if (!alive) return
          if (!data || !data.ok) throw new Error((data && data.error) || 'git-status')
          setStatus(data)
          if (data.isGit) setTag(data.defaultTag || ((data.tags && data.tags[0] && data.tags[0].name) || ''))
          setLoadingStatus(false)
        }).catch(function (e) {
          if (!alive) return
          setLoadingStatus(false)
          setStatusError(String(e && e.message || e))
        })
        return function () { alive = false }
      }, [wid, tick])

      useEffect(function () {
        if (!wid || !tag || !status || !status.isGit) return
        var alive = true
        setLoadingDiff(true)
        setDiffError('')
        fetch(API + '/changes?workspaceId=' + encodeURIComponent(wid) + '&tag=' + encodeURIComponent(tag) + '&includeWorktree=' + (includeWorktree ? '1' : '0'))
          .then(function (r) { return r.json() })
          .then(function (data) {
            if (!alive) return
            if (!data || !data.ok) throw new Error((data && data.error) || 'changes')
            setDiff(data)
            setLoadingDiff(false)
            setContextFilter('')
          })
          .catch(function (e) {
            if (!alive) return
            setLoadingDiff(false)
            setDiffError(String(e && e.message || e))
          })
        return function () { alive = false }
      }, [wid, tag, includeWorktree, tick, status])

      const tags = (status && status.tags) || []
      const controls = h('div', { className: 'dddm-diffHead' },
        h('div', null,
          h('h2', { className: 'dddm-sectionTitle' }, t('versionDiff')),
          h('p', { className: 'dddm-note' }, t('versionDiffHint')),
        ),
        h('div', { className: 'dddm-toolbar' },
          tags.length ? h('label', { className: 'dddm-toolbarLabel' }, t('diffBaseTag') + ' ',
            h('select', { className: 'dddm-select', value: tag, 'aria-label': t('diffBaseTag'), onChange: function (e) { setTag(e.target.value) } },
              tags.map(function (tg) { return h('option', { key: tg.name, value: tg.name }, tg.name + (tg.date ? ' · ' + tg.date.slice(0, 10) : '')) })
            )
          ) : null,
          tags.length ? h('label', { className: 'dddm-diffCheck' },
            h('input', { type: 'checkbox', checked: includeWorktree, onChange: function (e) { setIncludeWorktree(e.target.checked) } }),
            ' ' + t('diffIncludeWorktree') + (status && status.dirtyCount ? ' (' + status.dirtyCount + ')' : '')
          ) : null,
          h('button', { type: 'button', className: 'dddm-button', onClick: function () { setTick(function (x) { return x + 1 }) } }, t('refresh')),
        ),
      )

      function frame(child) { return h('div', { className: 'dddm-diffView' }, controls, child) }

      if (loadingStatus) return frame(h('div', { className: 'dddm-empty' }, t('loading')))
      if (statusError) return frame(h('div', { className: 'dddm-error', role: 'alert' }, statusError))
      if (!status) return frame(h('div', { className: 'dddm-empty' }, t('loading')))
      if (!status.isGit) return frame(h('div', { className: 'dddm-emptyBig' },
        h('h2', null, t('diffNoGit')),
        h('p', null, t('diffNoGitHint')),
      ))
      if (!tags.length) return frame(h('div', { className: 'dddm-emptyBig' },
        h('h2', null, t('diffNoTags')),
        h('p', null, t('diffNoTagsHint')),
      ))
      if (loadingDiff) return frame(h('div', { className: 'dddm-empty' }, t('loading')))
      if (diffError) return frame(h('div', { className: 'dddm-error', role: 'alert' }, diffError))
      if (!diff) return frame(h('div', { className: 'dddm-empty' }, t('loading')))

      const summary = diff.summary || {}
      const allChanges = toArray(diff.changes)
      const allImpacts = toArray(diff.impacts)
      const checks = toArray(diff.checks)
      const pendingChecks = checks.filter(function (c) { return c.level === 'warn' || c.level === 'error' }).length
      const filterStat = (diff.contextStats || []).find(function (g) { return g.contextId === contextFilter })
      const changes = contextFilter ? allChanges.filter(function (c) { return c.contextId === contextFilter }) : allChanges
      const impacts = contextFilter ? allImpacts.filter(function (c) { return c.contextId === contextFilter }) : allImpacts
      const changeCounts = {}
      for (const g of (diff.contextStats || [])) changeCounts[g.contextId] = g.total

      function diffStat(kind, value, label) {
        return h('div', { className: 'dddm-stat dddm-diffStat', 'data-kind': kind },
          h('div', { className: 'dddm-statValue' }, value),
          h('div', { className: 'dddm-statLabel' }, label),
        )
      }

      function diffPreview(before, after) {
        var a = String(before === null || before === undefined ? '' : before).replace(/\s+/g, ' ').trim()
        var b = String(after === null || after === undefined ? '' : after).replace(/\s+/g, ' ').trim()
        if (a === b) return { before: '', after: a.length > 90 ? a.slice(0, 89) + '…' : a }
        var p = 0
        while (p < a.length && p < b.length && a.charCodeAt(p) === b.charCodeAt(p)) p++
        var s = 0
        while (s < a.length - p && s < b.length - p && a.charCodeAt(a.length - 1 - s) === b.charCodeAt(b.length - 1 - s)) s++
        var ctx = 24
        var as = Math.max(0, p - ctx), ae = Math.min(a.length, a.length - s + ctx)
        var bs = Math.max(0, p - ctx), be = Math.min(b.length, b.length - s + ctx)
        var av = (as > 0 ? '…' : '') + a.slice(as, ae) + (ae < a.length ? '…' : '')
        var bv = (bs > 0 ? '…' : '') + b.slice(bs, be) + (be < b.length ? '…' : '')
        if (av.length > 150) av = av.slice(0, 149) + '…'
        if (bv.length > 150) bv = bv.slice(0, 149) + '…'
        return { before: av, after: bv }
      }

      const changeGroups = []
      const changeGroupIndex = {}
      for (const ch of changes) {
        var groupKey = ch.contextId || '__global__'
        if (!changeGroupIndex[groupKey]) {
          changeGroupIndex[groupKey] = { key: groupKey, name: ch.contextName || t('diffGlobalScope'), items: [] }
          changeGroups.push(changeGroupIndex[groupKey])
        }
        changeGroupIndex[groupKey].items.push(ch)
      }

      const impactGroups = []
      const impactGroupIndex = {}
      for (const it of impacts) {
        if (!impactGroupIndex[it.kind]) {
          impactGroupIndex[it.kind] = { kind: it.kind, label: diffKindLabel(t, it.kind), items: [] }
          impactGroups.push(impactGroupIndex[it.kind])
        }
        impactGroupIndex[it.kind].items.push(it)
      }

      return frame(h('div', null,
        h('div', { className: 'dddm-diffCompare' },
          h('div', { className: 'dddm-diffEndpoint' },
            h('span', { className: 'dddm-diffEndpointLabel' }, t('diffBaseTag')),
            h('strong', null, diff.base.tag),
            h('span', { className: 'dddm-code' }, diff.base.short),
          ),
          h('div', { className: 'dddm-diffArrow', 'aria-hidden': true }, '→'),
          h('div', { className: 'dddm-diffEndpoint' },
            h('span', { className: 'dddm-diffEndpointLabel' }, t('diffCurrentBranch')),
            h('strong', null, status.branch || 'HEAD'),
            h('span', { className: 'dddm-code' }, status.head ? status.head.short : ''),
          ),
          h('div', { className: 'dddm-diffFacts' },
            h('span', null, (summary.commits || 0) + ' ' + t('diffCommits')),
            h('span', null, (summary.files || 0) + ' ' + t('diffFiles')),
            h('span', null, (summary.contexts || 0) + ' ' + t('diffContexts')),
          ),
        ),
        h('div', { className: 'dddm-stats' },
          diffStat('added', summary.added || 0, t('diffAdded')),
          diffStat('modified', summary.modified || 0, t('diffModified')),
          diffStat('removed', summary.removed || 0, t('diffRemoved')),
          diffStat('impact', allImpacts.length, t('diffImpactCandidates')),
          diffStat('pending', pendingChecks, t('diffPending')),
        ),
        (summary.total || 0) ? h('div', { className: 'dddm-diffBar', 'aria-hidden': true },
          summary.added ? h('span', { className: 'dddm-diffBarSeg', 'data-kind': 'added', style: { flexGrow: summary.added } }) : null,
          summary.modified ? h('span', { className: 'dddm-diffBarSeg', 'data-kind': 'modified', style: { flexGrow: summary.modified } }) : null,
          summary.removed ? h('span', { className: 'dddm-diffBarSeg', 'data-kind': 'removed', style: { flexGrow: summary.removed } }) : null,
        ) : null,
        h('section', null,
          h(ContextMapGraph, {
            contexts: toArray(props.snap && props.snap.contexts),
            relationships: toArray(props.snap && props.snap.relationships),
            activeId: contextFilter || undefined,
            changeCounts: changeCounts,
            onSelect: function (id) { setContextFilter(function (prev) { return prev === id ? '' : id }) },
            t: t,
          }),
          h('div', { className: 'dddm-mapHint' }, t('diffMapHint')),
        ),
        contextFilter ? h('div', { className: 'dddm-filterBar' },
          h('span', null, (filterStat ? filterStat.contextName : contextFilter)),
          h('button', { type: 'button', className: 'dddm-refChip', onClick: function () { setContextFilter('') } }, t('diffClearFilter')),
        ) : null,
        h('section', null,
          h('h3', { className: 'dddm-sectionTitle' }, t('diffChangesTitle') + ' (' + changes.length + ')'),
          changeGroups.length ? changeGroups.map(function (g) {
            return h('div', { key: g.key, className: 'dddm-diffGroup' },
              h('div', { className: 'dddm-diffGroupHead' },
                h('span', { className: 'dddm-diffGroupTitle' }, g.name),
                h('span', { className: 'dddm-diffGroupCount' }, g.items.length),
              ),
              h('div', { className: 'dddm-diffGrid' }, g.items.map(function (ch, i) {
                var fcs = ch.fieldChanges || []
                var title = t('jumpHint') + (fcs.length ? '\n' + fcs.map(function (fc) { return fc.field + ': ' + fc.before + ' → ' + fc.after }).join('\n') : '')
                return h('button', { key: ch.contextId + '|' + ch.kind + '|' + ch.id + '|' + i, type: 'button', className: 'dddm-diffChange', 'data-action': ch.action, title: title, onClick: function () { if (props.onOpen) props.onOpen(ch) } },
                  h('span', { className: 'dddm-diffChangeHead' },
                    h('span', { className: 'dddm-badge', 'data-kind': ch.action === 'added' ? 'success' : ch.action === 'removed' ? 'error' : undefined }, t(ch.action === 'added' ? 'diffAdded' : ch.action === 'removed' ? 'diffRemoved' : 'diffModified')),
                    h('span', { className: 'dddm-code' }, diffKindLabel(t, ch.kind)),
                    h('span', { className: 'dddm-diffName' }, ch.name || ch.id),
                    h('span', { className: 'dddm-code' }, ch.id),
                  ),
                  fcs.length ? h('span', { className: 'dddm-diffFieldList' }, fcs.slice(0, 2).map(function (fc, k) {
                    var pv = diffPreview(fc.before, fc.after)
                    return h('span', { key: fc.field || k, className: 'dddm-diffFieldLine' },
                      h('span', { className: 'dddm-diffFieldName' }, fc.field),
                      h('span', { className: 'dddm-diffFieldBefore' }, pv.before),
                      h('span', { className: 'dddm-diffFieldArrow' }, '→'),
                      h('span', { className: 'dddm-diffFieldAfter' }, pv.after),
                    )
                  })) : null,
                  fcs.length > 2 ? h('span', { className: 'dddm-diffFields' }, '+' + (fcs.length - 2) + ' ' + t('statsMore')) : null,
                )
              })),
            )
          }) : h('div', { className: 'dddm-empty' }, t('diffNoChanges')),
        ),
        impacts.length ? h('section', null,
          h('h3', { className: 'dddm-sectionTitle' }, t('diffImpactCandidates') + ' (' + impacts.length + ')'),
          h('p', { className: 'dddm-note' }, t('diffImpactHint')),
          h('div', { className: 'dddm-impactGrid' }, impactGroups.map(function (g) {
            var vias = []
            for (const it of g.items) {
              var via = String(it.via || '').replace(/\.\d+$/, '')
              if (via && vias.indexOf(via) < 0) vias.push(via)
            }
            return h('div', { key: g.kind, className: 'dddm-impactCard' },
              h('div', { className: 'dddm-impactCardHead' },
                h('span', { className: 'dddm-impactKind' }, g.label),
                h('span', { className: 'dddm-impactCount' }, g.items.length),
                vias.length ? h('span', { className: 'dddm-impactVia' }, vias.slice(0, 2).join(' / ')) : null,
              ),
              h('div', { className: 'dddm-impactChips' }, g.items.map(function (it, i) {
                var via = String(it.via || '').replace(/\.\d+$/, '')
                var tip = (it.name || it.id) + ' · ' + via + (it.from ? ' · ' + (it.from.name || it.from.id) : '')
                var chipLabel = it.name && it.name !== it.id && it.name.length <= 30 ? it.name : it.id
                return h('button', { key: it.contextId + '|' + it.kind + '|' + it.id + '|' + i, type: 'button', className: 'dddm-impactChip', title: tip, onClick: function () { if (props.onOpen) props.onOpen(it) } }, chipLabel)
              })),
            )
          })),
        ) : null,
        (diff.contracts || []).length ? h('details', { className: 'dddm-relDetails' },
          h('summary', null, t('diffContracts') + ' (' + diff.contracts.length + ')'),
          h('div', { className: 'dddm-relList' }, diff.contracts.map(function (c, i) {
            return h('div', { key: i, className: 'dddm-rel' },
              h('strong', null, c.fromName), h('span', null, t('relationArrow')), h('strong', null, c.toName),
              h('span', { className: 'dddm-relPattern' }, c.pattern || ''),
              c.description ? h('span', { className: 'dddm-relPattern' }, '· ' + c.description) : null,
            )
          })),
        ) : null,
        h('section', null,
          h('h3', { className: 'dddm-sectionTitle' }, t('diffChecks')),
          h('div', { className: 'dddm-checkList' }, checks.map(function (c, i) {
            var icon = c.level === 'error' ? '✕' : c.level === 'warn' ? '!' : c.level === 'ok' ? '✓' : 'i'
            return h('div', { key: i, className: 'dddm-checkItem', 'data-level': c.level },
              h('span', { className: 'dddm-checkIcon', 'aria-hidden': true }, icon),
              h('span', null, c.text),
            )
          })),
          diff.validation && toArray(diff.validation.issues).length ? h('details', { className: 'dddm-relDetails' },
            h('summary', null, t('diffValidationIssues') + ' (' + diff.validation.issues.length + ')'),
            h('ul', null, diff.validation.issues.slice(0, 30).map(function (it, i) { return h('li', { key: i }, it.message) })),
          ) : null,
        ),
        (diff.commits && diff.commits.length) ? h('details', { className: 'dddm-relDetails' },
          h('summary', null, t('diffCommits') + ' (' + diff.commits.length + ')'),
          h('div', { className: 'dddm-commitList' }, diff.commits.map(function (c) { return h('div', { key: c.hash, className: 'dddm-commitRow' }, h('code', null, c.short), ' ', c.subject) })),
        ) : null,
        (diff.files && diff.files.length) ? h('details', { className: 'dddm-relDetails' },
          h('summary', null, t('diffFiles') + ' (' + diff.files.length + ')'),
          h('div', { className: 'dddm-fileList' }, diff.files.map(function (f, i) { return h('div', { key: i, className: 'dddm-commitRow' }, h('code', null, f.status), ' ', f.path) })),
        ) : null,
      ))
    }

    function DddPanel(props) {
      const t = props.t
      const [workspaces, setWorkspaces] = useState(null)
      const [wid, setWid] = useState(function () { try { return window.localStorage.getItem(STORAGE_KEY) || '' } catch (e) { return '' } })
      const [snap, setSnap] = useState(null)
      const [loadingWs, setLoadingWs] = useState(true)
      const [loadingModel, setLoadingModel] = useState(false)
      const [error, setError] = useState('')
      const [tick, setTick] = useState(0)
      const [contextId, setContextId] = useState('')
      const [showIssues, setShowIssues] = useState(false)
      const [view, setView] = useState('model')
      const [search, setSearch] = useState('')
      const [searchStatus, setSearchStatus] = useState('all')
      const [pendingJump, setPendingJump] = useState(null)
      const [evidencePreview, setEvidencePreview] = useState(null)

      useEffect(function () {
        var alive = true
        setLoadingWs(true)
        fetch(API + '/workspaces').then(function (r) { return r.json() }).then(function (data) {
          if (!alive) return
          if (!data || !data.ok) throw new Error((data && data.error) || 'workspaces')
          var list = toArray(data.workspaces)
          setWorkspaces(list)
          setLoadingWs(false)
          setWid(function (prev) {
            if (prev && list.some(function (w) { return w.id === prev })) return prev
            var stored = ''
            try { stored = window.localStorage.getItem(STORAGE_KEY) || '' } catch (e) {}
            if (stored && list.some(function (w) { return w.id === stored })) return stored
            var withModel = list.find(function (w) { return w.hasModel })
            return (withModel || list[0] || {}).id || ''
          })
        }).catch(function (e) {
          if (!alive) return
          setLoadingWs(false)
          setError(String(e && e.message || e))
        })
        return function () { alive = false }
      }, [tick])

      useEffect(function () {
        if (!wid) return
        try { window.localStorage.setItem(STORAGE_KEY, wid) } catch (e) {}
        var alive = true
        setLoadingModel(true)
        setError('')
        setSnap(function (prev) {
          return prev && prev.workspace && prev.workspace.id === wid ? prev : null
        })
        fetch(API + '/model?workspaceId=' + encodeURIComponent(wid)).then(function (r) { return r.json() }).then(function (data) {
          if (!alive) return
          if (!data || !data.ok) throw new Error((data && data.error) || 'model')
          setSnap(data)
          setLoadingModel(false)
        }).catch(function (e) {
          if (!alive) return
          setLoadingModel(false)
          setError(String(e && e.message || e))
        })
        return function () { alive = false }
      }, [wid, tick])

      useEffect(function () {
        var contexts = toArray(snap && snap.contexts)
        if (!contexts.length) { if (contextId) setContextId(''); return }
        if (contextId && contexts.some(function (c) { return c.id === contextId })) return
        var saved = ''
        try { saved = window.localStorage.getItem('dsh.dddModeler.context.' + wid) || '' } catch (e) {}
        if (saved && contexts.some(function (c) { return c.id === saved })) setContextId(saved)
        else setContextId((contexts[0] || {}).id || '')
      }, [snap, wid])

      useEffect(function () {
        if (!wid || !contextId) return
        try { window.localStorage.setItem('dsh.dddModeler.context.' + wid, contextId) } catch (e) {}
      }, [wid, contextId])

      useEffect(function () {
        function onVisible() {
          if (document.visibilityState === 'visible') setTick(function (x) { return x + 1 })
        }
        document.addEventListener('visibilitychange', onVisible)
        return function () { document.removeEventListener('visibilitychange', onVisible) }
      }, [])

      useEffect(function () {
        function onKey(e) {
          if (e.key === 'Escape') { setEvidencePreview(null); return }
          if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
          var ae = document.activeElement
          if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable)) return
          var el = document.getElementById('dddm-search')
          if (el) { e.preventDefault(); el.focus(); if (el.select) el.select() }
        }
        document.addEventListener('keydown', onKey)
        return function () { document.removeEventListener('keydown', onKey) }
      }, [])

      const contexts = toArray(snap && snap.contexts)
      const currentContext = contexts.find(function (c) { return c.id === contextId }) || null
      const currentDoc = (snap && snap.docs && contextId && snap.docs[contextId]) || {}
      const counts = (snap && snap.counts) || {}
      const validation = (snap && snap.validation) || null
      const metrics = (snap && snap.metrics) || (validation && validation.metrics) || null
      const issues = toArray(validation && validation.issues)
      const issueTotal = (validation && validation.issueTotal) || issues.length
      const rels = toArray(snap && snap.relationships)
      const selectedWorkspace = toArray(workspaces).find(function (w) { return w.id === wid }) || null

      const topStats = useMemo(function () {
        return [
          ['countContexts', counts.contexts],
          ['countGlossary', counts.glossary],
          ['countAggregate', counts.aggregate],
          ['countInvariant', counts.invariant],
          ['countStateMachine', counts.stateMachine],
          ['countDomainEvent', counts.domainEvent],
        ]
      }, [counts])

      const searchResults = useMemo(function () {
        const q = search.trim().toLowerCase()
        if (!q || !snap || !snap.initialized) return []
        const out = []
        const hit = function (x) { try { return JSON.stringify(x || '').toLowerCase().indexOf(q) >= 0 } catch (e) { return false } }
        const allowed = function (status) { return searchStatus === 'all' || (status || '') === searchStatus }
        contexts.forEach(function (c) {
          if (hit(c.name) || hit(c.id) || hit(c.description)) {
            out.push({ contextId: c.id, contextName: c.name || c.id, tab: 'overview', id: '', title: c.name || c.id, detail: String(c.description || '').slice(0, 110), kind: t('countContexts'), status: c.status || '' })
          }
          const d = (snap.docs && snap.docs[c.id]) || {}
          const groups = [
            ['glossary', 'glossary', t('countGlossary')],
            ['aggregates', 'aggregates', t('countAggregate')],
            ['invariants', 'invariants', t('countInvariant')],
            ['stateMachines', 'states', t('countStateMachine')],
            ['domainEvents', 'events', t('countDomainEvent')],
            ['commands', 'events', t('countCommand')],
            ['policies', 'events', t('countPolicy')],
            ['services', 'other', t('countService')],
            ['repositories', 'other', t('countRepository')],
            ['factories', 'other', t('countFactory')],
            ['useCases', 'other', t('countUseCase')],
            ['readModels', 'other', t('countReadModel')],
          ]
          groups.forEach(function (g) {
            toArray(d[g[0]]).forEach(function (it) {
              if (!allowed(it.status) || !hit(it)) return
              out.push({
                contextId: c.id, contextName: c.name || c.id, tab: g[1], id: it.id || '',
                title: it.term || it.name || it.title || it.id || it.statement || '',
                detail: String(it.definition || it.description || it.statement || '').slice(0, 110),
                kind: g[2], status: it.status || '',
              })
            })
          })
        })
        toArray(snap.decisions).forEach(function (d) {
          if (!d.context || !allowed(d.status) || !hit(d)) return
          const c = contexts.find(function (x) { return x.id === d.context })
          if (!c) return
          out.push({ contextId: c.id, contextName: c.name || c.id, tab: 'decisions', id: d.id || '', title: d.title || d.id, detail: String(d.decision || '').slice(0, 110), kind: t('decisions'), status: d.status || '' })
        })
        return out.slice(0, 80)
      }, [snap, search, searchStatus, t])

      function chooseContext(id) {
        setContextId(id)
        window.setTimeout(function () {
          var el = document.getElementById('dddm-context-detail')
          if (!el) return
          var page = el.closest ? el.closest('.dddm-page') : null
          if (page) page.scrollTop = page.scrollTop + el.getBoundingClientRect().top - page.getBoundingClientRect().top - 16
          else if (typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'start' })
        }, 80)
      }

      function contextName(id) {
        var x = contexts.find(function (c) { return c.id === id })
        return x ? (x.name || x.id) : id
      }

      function openEvidence(path, line) {
        var ln = Number(line) || 1
        setEvidencePreview({ path: path, line: ln, loading: true, error: '', data: null })
        window.setTimeout(function () { var pv = document.getElementById('dddm-evidence-preview'); if (pv && pv.scrollIntoView) pv.scrollIntoView({ block: 'center' }) }, 30)
        fetch(API + '/evidence?workspaceId=' + encodeURIComponent(wid) + '&path=' + encodeURIComponent(path) + '&line=' + encodeURIComponent(String(ln)))
          .then(function (r) { return r.json() })
          .then(function (data) {
            if (!data || !data.ok) throw new Error((data && data.error) || 'evidence')
            setEvidencePreview(function (prev) { if (!prev || prev.path !== path) return prev; return { path: path, line: data.line || ln, loading: false, error: '', data: data } })
          })
          .catch(function (e) {
            setEvidencePreview(function (prev) { if (!prev || prev.path !== path) return prev; return { path: path, line: ln, loading: false, error: String(e && e.message || e), data: null } })
          })
      }

      function handlePageClick(e) {
        var el = e.target
        while (el && el !== e.currentTarget) {
          if (el.getAttribute) {
            var p = el.getAttribute('data-evidence-path')
            if (p) { e.preventDefault(); openEvidence(p, el.getAttribute('data-evidence-line')); return }
          }
          el = el.parentNode
        }
      }

      function openSearchResult(r) {
        setSearch('')
        setSearchStatus('all')
        setPendingJump({ tab: r.tab || 'overview', id: r.id || '', n: Date.now() })
        setContextId(r.contextId)
        if (r.tab === 'overview') {
          window.setTimeout(function () {
            var el = document.getElementById('dddm-context-detail')
            if (!el) return
            var page = el.closest ? el.closest('.dddm-page') : null
            if (page) page.scrollTop = page.scrollTop + el.getBoundingClientRect().top - page.getBoundingClientRect().top - 16
          }, 100)
        }
      }

      function openDiffTarget(ch) {
        if (!ch || !ch.contextId) return
        setView('model')
        setSearch('')
        setPendingJump({ tab: diffTabForKind(ch.kind), id: ch.id || '', n: Date.now() })
        setTick(function (x) { return x + 1 })
        chooseContext(ch.contextId)
      }

      if (loadingWs && !workspaces) {
        return h('div', { className: 'dddm-page' }, h('style', null, STYLES), h('div', { className: 'dddm-inner' }, h('p', { className: 'dddm-empty' }, t('loading'))))
      }

      return h('div', { className: 'dddm-page', onClick: handlePageClick },
        h('style', null, STYLES),
        h('div', { className: 'dddm-inner' },
          h('header', { className: 'dddm-head' },
            h('div', null,
              h('div', { className: 'dddm-kicker' }, t('kicker')),
              h('h1', null, t('title')),
              h('p', { className: 'dddm-sub' }, t('subtitle')),
              h('div', { className: 'dddm-viewSwitch', role: 'tablist', 'aria-label': t('viewLabel') },
                h('button', { type: 'button', role: 'tab', className: 'dddm-viewTab', 'aria-selected': view === 'model', 'data-active': view === 'model' ? 'true' : undefined, onClick: function () { setView('model') } }, t('viewModel')),
                h('button', { type: 'button', role: 'tab', className: 'dddm-viewTab', 'aria-selected': view === 'diff', 'data-active': view === 'diff' ? 'true' : undefined, onClick: function () { setView('diff'); setSearch(''); setEvidencePreview(null); setTick(function (x) { return x + 1 }) } }, t('versionDiff')),
              ),
            ),
            h('div', { className: 'dddm-toolbar' },
              h('input', { id: 'dddm-search', type: 'search', className: 'dddm-searchInput', value: search, placeholder: t('searchPlaceholder'), 'aria-label': t('searchPlaceholder'), onChange: function (e) { setSearch(e.target.value) } }),
              h('span', { className: 'dddm-toolbarLabel' }, t('workspace')),
              h('select', { className: 'dddm-select', value: wid, 'aria-label': t('workspace'), onChange: function (e) { setWid(e.target.value) } },
                toArray(workspaces).map(function (w) { return h('option', { key: w.id, value: w.id }, w.title + (w.hasModel ? '' : ' · ' + t('noModel'))) }),
              ),
              h('button', { type: 'button', className: 'dddm-button', title: t('refreshHint'), onClick: function () { setTick(function (x) { return x + 1 }) } }, t('refresh')),
            ),
          ),
          search.trim() ? h('div', { className: 'dddm-searchPanel' },
            h('div', { className: 'dddm-searchPanelHead' },
              h('span', null, t('searchResultCount') + ': ' + searchResults.length),
              h('select', { className: 'dddm-select dddm-searchFilter', value: searchStatus, 'aria-label': t('searchFilterLabel'), onChange: function (e) { setSearchStatus(e.target.value) } },
                h('option', { value: 'all' }, t('searchAll')),
                h('option', { value: 'proposed' }, t('searchProposed')),
                h('option', { value: 'accepted' }, t('searchAccepted')),
              ),
              h('button', { type: 'button', className: 'dddm-button', style: { marginLeft: 'auto' }, onClick: function () { setSearch('') } }, t('closePreview')),
            ),
            searchResults.length ? h('div', { className: 'dddm-searchList' }, searchResults.map(function (r, i) {
              return h('button', { key: i, type: 'button', className: 'dddm-searchRow', onClick: function () { openSearchResult(r) } },
                h('span', { className: 'dddm-searchKind' }, r.kind),
                h('span', { className: 'dddm-searchTitle' }, r.title || r.id),
                h('span', { className: 'dddm-searchCtx' }, r.contextName),
                r.detail ? h('span', { className: 'dddm-searchDetail' }, r.detail) : null,
              )
            })) : h('div', { className: 'dddm-empty' }, t('searchNoResults')),
          ) : null,
          evidencePreview ? h('div', { id: 'dddm-evidence-preview', className: 'dddm-evidencePreview', role: 'region', 'aria-label': t('evidencePreview') },
            h('div', { className: 'dddm-evidencePreviewHead' },
              h('strong', null, t('evidencePreview') + ' · ' + evidencePreview.path + (evidencePreview.line ? ':' + evidencePreview.line : '')),
              h('button', { type: 'button', className: 'dddm-button', onClick: function () { setEvidencePreview(null) } }, t('closePreview')),
            ),
            evidencePreview.loading ? h('div', { className: 'dddm-note' }, t('loading')) : null,
            evidencePreview.error ? h('div', { className: 'dddm-error' }, t('evidenceLoadError') + ': ' + evidencePreview.error) : null,
            evidencePreview.data ? h('pre', { className: 'dddm-codeBlock' }, evidencePreview.data.snippet.map(function (ln) { return String(ln.line).padStart(4, ' ') + '  ' + ln.text }).join('\n')) : null,
          ) : null,
          error ? h('div', { className: 'dddm-error', role: 'alert' }, t('loadError') + ': ' + error + ' ', h('button', { type: 'button', className: 'dddm-button', onClick: function () { setTick(function (x) { return x + 1 }) } }, t('retry'))) : null,
          selectedWorkspace ? h('div', { className: 'dddm-path' }, selectedWorkspace.path) : null,
          (snap && snap.initialized && snap.project && snap.project.name) ? h('div', { className: 'dddm-meta' }, h('strong', null, snap.project.name), snap.project.description ? h('span', null, ' · ' + snap.project.description) : null) : null,
          (workspaces && workspaces.length === 0) ? h('div', { className: 'dddm-emptyBig' }, h('p', null, t('noWorkspaces'))) : null,
          loadingModel ? h('div', { className: 'dddm-empty' }, t('loading')) : null,

          (snap && !snap.initialized) ? h('div', { className: 'dddm-emptyBig' },
            h('h2', null, t('notInitialized')),
            h('p', null, t('initHint')),
          ) : null,

          (snap && snap.initialized && view === 'model') ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
            h('div', { className: 'dddm-stats' }, topStats.map(function (row) { return h(StatCard, { key: row[0], value: row[1] || 0, label: t(row[0]) }) })),
            validation ? h('div', { className: 'dddm-issues', 'data-severity': validation.errorCount > 0 ? 'error' : undefined },
              h('div', null,
                validation.errorCount === 0 && validation.warningCount === 0
                  ? h('span', { className: 'dddm-ok' }, t('validationOk'))
                  : h('span', null,
                      validation.errorCount > 0 ? (t('validationError') + ' · ' + t('error') + ' ' + validation.errorCount) : t('validationWarn'),
                      validation.warningCount > 0 ? ' · ' + t('warning') + ' ' + validation.warningCount : ''
                    ),
                issues.length > 0 ? h('button', { type: 'button', className: 'dddm-button', style: { marginLeft: '8px' }, onClick: function () { setShowIssues(function (x) { return !x }) } }, showIssues ? t('hideIssues') : t('showIssues')) : null,
                issueTotal > Math.min(issues.length, 30) ? h('span', { className: 'dddm-note' }, ' · ' + t('showingIssues') + ' ' + Math.min(issues.length, 30) + ' / ' + issueTotal) : null
              ),
              showIssues && issues.length ? h('ul', null, issues.slice(0, 30).map(function (it, i) {
                return h('li', { key: i }, '[' + (it.severity === 'error' ? t('error') : t('warning')) + '] ' + it.message)
              })) : null,
            ) : null,
            metrics ? h('div', { className: 'dddm-coverage' },
              h('span', { className: 'dddm-coverageLabel' }, t('coverage')),
              h(CoverageItem, { label: t('covTerms'), hit: metrics.termsDefined, total: metrics.termsTotal }),
              h(CoverageItem, { label: t('covInvariants'), hit: metrics.aggWithInvariant, total: metrics.aggTotal }),
              h(CoverageItem, { label: t('covStateMachines'), hit: metrics.aggWithStateMachine, total: metrics.aggTotal }),
              h(CoverageItem, { label: t('covEvidence'), hit: metrics.itemsWithEvidence, total: metrics.totalItems }),
            ) : null,
            rels.length ? h('section', null,
              h('h2', { className: 'dddm-sectionTitle' }, t('contextMap')),
              h(ContextMapGraph, { contexts: contexts, relationships: rels, activeId: contextId, onSelect: chooseContext, t: t }),
              h('div', { className: 'dddm-mapHint' }, t('mapHint')),
              h('details', { className: 'dddm-relDetails' },
                h('summary', null, t('relationDetails') + ' (' + rels.length + ')'),
                h('div', { className: 'dddm-relList' }, rels.map(function (r, i) {
                  return h('div', { key: r.id || i, className: 'dddm-rel' },
                    h('strong', null, contextName(r.from)), h('span', null, t('relationArrow')), h('strong', null, contextName(r.to)),
                    h('span', { className: 'dddm-relPattern' }, r.pattern || ''),
                    r.description ? h('span', { className: 'dddm-relPattern' }, '· ' + r.description) : null,
                  )
                })),
              ),
            ) : null,
            h('section', null,
              h('h2', { className: 'dddm-sectionTitle' }, t('contexts')),
              contexts.length ? h('div', { className: 'dddm-contextGrid' }, contexts.map(function (c) {
                return h('button', { key: c.id, type: 'button', className: 'dddm-context', 'data-active': c.id === contextId ? 'true' : undefined, 'aria-pressed': c.id === contextId, onClick: function () { chooseContext(c.id) } },
                  h('span', { className: 'dddm-contextName' }, c.name || c.id),
                  h('span', { className: 'dddm-badge', 'data-kind': c.subdomain === 'supporting' ? 'success' : c.subdomain === 'generic' ? 'warn' : undefined }, subdomainLabel(t, c.subdomain)),
                  c.description ? h('span', { className: 'dddm-contextDesc' }, c.description) : null,
                  h('span', { className: 'dddm-contextDesc' }, (c.counts && c.counts.aggregate) || 0, ' ' + t('countAggregate').toLowerCase() + ' · ', (c.counts && c.counts.glossary) || 0, ' ' + t('termsMore')),
                )
              })) : h('div', { className: 'dddm-empty' }, t('emptyModelHint')),
            ),
            currentContext ? h('section', { id: 'dddm-context-detail', className: 'dddm-context-detail' },
              h('h2', { className: 'dddm-sectionTitle' }, currentContext.name || currentContext.id),
              h(ContextDetail, { context: currentContext, doc: currentDoc, decisions: toArray(snap.decisions), t: t, contexts: contexts, onChooseContext: chooseContext, jump: pendingJump }),
            ) : h('p', { className: 'dddm-empty' }, t('pickContext')),
            (snap.decisions && snap.decisions.length) ? h('details', { className: 'dddm-allDecisions' },
              h('summary', { className: 'dddm-allDecisionsSummary' }, t('allDecisions') + ' (' + snap.decisions.length + ')'),
              h('p', { className: 'dddm-note', style: { margin: '0 0 8px' } }, t('allDecisionsHint')),
              h(Table, { t: t, rows: snap.decisions, columns: [
                { label: t('fieldId'), key: 'id' },
                { label: t('fieldName'), key: 'title' },
                { label: t('fieldDecision'), key: 'decision' },
                { label: t('fieldScope'), value: function (d) { return d.context ? contextName(d.context) : '—' } },
                { label: t('fieldStatus'), key: 'status' },
                { label: t('fieldDate'), key: 'date' },
                { label: t('fieldEvidence'), value: function (d) { return evidenceNode(d.evidence, t) } },
              ] }),
            ) : null,
          ) : null,
          (snap && snap.initialized && view === 'diff') ? h(VersionDiffPanel, { wid: wid, snap: snap, t: t, onOpen: openDiffTarget }) : null,
        )
      )
    }

    function PanelIcon(props) {
      const size = props.size || 16
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', 'aria-hidden': true, style: { display: 'block' } },
        h('path', { d: 'M8 2.5v4.3M3.3 11.5l2.4-1.9M12.7 11.5l-2.4-1.9', fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
        h('path', { d: 'M8 6.4l2.7 1.6L8 9.6 5.3 8 8 6.4Z', fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinejoin: 'round' }),
        h('circle', { cx: 8, cy: 2.7, r: 1.4, fill: 'currentColor' }),
        h('circle', { cx: 3, cy: 12.3, r: 1.4, fill: 'currentColor' }),
        h('circle', { cx: 13, cy: 12.3, r: 1.4, fill: 'currentColor' }),
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(function () { return ctx.locale.register(NS, 'zh', DICTIONARIES.zh) })
        ctx.effect(function () { return ctx.locale.register(NS, 'en', DICTIONARIES.en) })
        var t = ctx.locale.bind(NS)
        ctx.slots.inject('main', function () {
          return ctx.slots.register({ name: 'main', key: PANEL_ID }, function () { return h(DddPanel, { t: t }) })
        })
        ctx.slots.inject('sidebar.panellist', function () {
          return ctx.slots.register({ name: 'sidebar.panellist', id: PANEL_ID, order: PANEL_ORDER, label: function () { return t('panelLabel') } }, PanelIcon)
        })
      },
    }
  },
})
