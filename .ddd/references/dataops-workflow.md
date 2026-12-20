# DataOps 示例 · 术语与门禁来源（节录）

来源：DSH DataOps CICD / DataOps Workflow 技能说明（2026-12-20 摘录）。
本文件为 `.ddd` 中的 DataOps 示例模型提供可定位的证据引用，不是业务系统交付物。

## DataOps CICD · 输入与产出

- 输入：develop.yaml + 多产物；SE review approval + Committer merge record；commit / 版本。
- 产出：deliverables/cicd/cicd.yaml、artifact/dataops-<target>-<version>.tar.gz、artifact/manifest.json、artifact/checksums.txt、reports/pipeline.log、reports/scan.json、reports/test.md、release/deployment-status.yaml。
- 一次运行执行 build / scan / test / package；用 workitemId 记录 Stage 5 完成。

## DataOps CICD · 门禁

- 确认 Stage 4 已合并，否则不触发。
- pipeline 成功；制品包生成、manifest / checksum 完整。
- 官方 scan 无 blocking；测试有 manual / automated 记录。
- 无 blocking gap；commit / 包 / digest 可追溯。
- Stage 5 pass 以 pipeline 成功 + 制品包生成为界；外部环境状态不是 DataOps 门禁。
- 外部审批 ID / 状态只记录，不伪造审批；mock 只模拟 dev→sit→uat→beta→gamma 状态。

## DataOps CICD · 禁止

- 不使用 DSH 原生 approval。
- mock 不执行真实部署；internal 仅在用户确认后执行部署，不执行回滚。
- 不把 Stage 4 开发产物冒充 Stage 5 官方制品；mock 状态不冒充真实部署。

## DataOps Workflow · 阶段推进

- 按 0+1 → Stage 5 推进；遇到审批门禁停下。
- 需求、设计、方案、技术方案、开发验证与 CICD 分别形成阶段交付物，变更需保留可追溯记录。
