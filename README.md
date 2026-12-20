# dsh-ddd-modeler

DSH DDD 建模插件：在代码仓内用 YAML 维护领域模型，并提供领域模型可视化、版本增量、证据预览，以及从旧代码仓重建模型的配套 SKILL。

## 仓库结构

- [`dsh-ddd-modeler/`](dsh-ddd-modeler/) — 插件源码、文档和测试
- [`.ddd/`](.ddd/) — DataOps 领域模型示例（5 个限界上下文）

## 插件入口

- [README](dsh-ddd-modeler/README.md)
- 配套 SKILL: [`skills/ddd-model-from-code/SKILL.md`](dsh-ddd-modeler/skills/ddd-model-from-code/SKILL.md)

## 本地验证

```bash
cd dsh-ddd-modeler
node --test test/*.test.mjs
```
