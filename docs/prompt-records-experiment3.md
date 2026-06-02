# 软件构造实验 Prompt 使用记录表 — 实验 3

> 实验 3 主题：代码评审与重构方案设计
> 对应阶段：代码审查 → 问题识别 → 重构方案设计 → 方案实施 → 测试验证

---

## 代码审查阶段

| 编号 | Prompt 目标 | Prompt 摘要 | AI 输出摘要 | 人工修改内容 | 是否采纳 | 存在的问题 | 后续优化建议 |
|------|------------|------------|------------|------------|---------|-----------|------------|
| E3-01 | 完整项目理解 | 要求 AI 探索整个项目结构，了解技术栈、目录结构、功能模块、架构设计、关键文件内容 | AI 全面扫描项目文件，输出项目分析报告：技术栈（TypeScript + Node.js + Vitest）、DDD 四层架构、核心功能清单、146+ 测试覆盖、两套实现（DDD 版 + 简化版）的并存情况 | 无 | 是 | 无 | — |
| E3-02 | 软件构造层面代码评审 | 要求 AI 对项目进行软件构造层面的评审，重点指出：① 可扩展性问题 ② 可测试性问题 ③ 违反单一职责或开闭原则的部分 ④ 可以采用的重构方向。明确要求不给出风格意见，要求指出结构性问题 | 输出包含 17 个问题的评审报告：3 个 P0 问题（updatedAt 使用 new Date() 绕过 TimeProvider、排序 switch 语句违反 OCP、ProgressApplicationService 无测试）、6 个 P1 问题（硬编码 TaskListId、ReminderPolicy 分支重复、Task 构造器 9 参数、TaskMapper 多职责、UUID 值对象重复、JsonFileRepository delete 语义错误）、8 个 P2 问题 | 无 | 是 | ① 未明确区分"严重 bug"和"设计改进"的边界 ② 部分建议过于抽象，缺少具体代码示例 | 后续评审应增加"影响面分析"，标注每个问题影响哪些文件/哪些测试 |
| E3-03 | 将评审报告写入文件 | 要求 AI 将评审报告保存到 `docs/code-review-software-construction.md` | 生成完整的评审报告文档，包含目录、4 大维度问题分析（可扩展性/可测试性/SRP 违反/OCP 违反）、重构方向、优先级矩阵、问题密度统计 | 无 | 是 | 无 | — |

---

## 重构方案设计阶段

| 编号 | Prompt 目标 | Prompt 摘要 | AI 输出摘要 | 人工修改内容 | 是否采纳 | 存在的问题 | 后续优化建议 |
|------|------------|------------|------------|------------|---------|-----------|------------|
| E3-04 | 要求提出 TaskMapper 重构候选方案 | 要求 AI 针对 TaskMapper 的 SRP 和 OCP 问题，提出至少 2 个候选方案并进行比较：方案 A（低改动快速落地）和方案 B（更强扩展性结构清晰），要求将方案写入 `/docs` | 输出 `docs/refactoring-taskmapper-plans.md`：方案 A 拆分为 3 个模块（DomainFactory + FilterMapper + 精简版 TaskMapper），方案 B 引入接口契约 + DI + 序列化注册表 + SortFieldRegistry。包含 4 个维度对比（SRP/OCP/落地成本/长期维护）和推荐策略 | 无 | 是 | ① 方案描述偏重代码层面改动，未明确标注使用的设计模式 ② 优缺点描述不够结构化 | 后续方案文档应先列出"使用的设计模式清单"，再描述具体步骤 |
| E3-05 | 要求更清晰写出优缺点 | 要求 AI 在重构方案中更清晰地写出每个方案的优点和缺点 | 将对比分析部分重写为：方案 A 优缺点（7 条优点 + 5 条缺点）、方案 B 优缺点（7 条优点 + 7 条缺点）、4 维度评分对比表（SRP/OCP/落地成本/长期维护），每个优缺点带说明列 | 无 | 是 | 仍以代码变动为主，设计模式分析不足 | 应增加"每个方案使用的设计模式"独立章节 |
| E3-06 | 要求明确标注设计模式 | 指出方案 A 实际使用的设计模式要在重构方案中写清楚，不能只写代码改动 | 重写方案文档：方案 A 新增"使用的设计模式"表格（Factory Method / Registry / Separation of Concerns，并明确标注未使用 Strategy 和 DI 的原因），方案 B 新增对应表格（Strategy / Interface / DI / Registry / Factory Method / Composition Root）。文档底部新增"模式对照总表"，8 种模式横向对比 | 无 | 是 | — | — |

---

## 测试补充阶段

| 编号 | Prompt 目标 | Prompt 摘要 | AI 输出摘要 | 人工修改内容 | 是否采纳 | 存在的问题 | 后续优化建议 |
|------|------------|------------|------------|------------|---------|-----------|------------|
| E3-07 | 检查缺失测试并补齐 | 要求 AI 检查项目是否有确实测试，有则补齐缺失测试，并执行全部测试验证 | 发现 5 个测试盲区：UserId / TaskListId / User 实体 / ProgressApplicationService / TaskMapper。新建 5 个测试文件共 57 个用例。运行全部测试：之前 11 文件 220 用例 → 之后 16 文件 277 用例，全部通过 | 修复 1 个失败用例（状态迁移路径错误：todo 不能直接 → done，需经过 in_progress） | 是 | ProgressApplicationService 测试中状态迁移路径未考虑状态机合法路径限制 | 新增测试前应充分理解领域业务规则，避免写入非法路径 |

---

## 方案实施阶段

| 编号 | Prompt 目标 | Prompt 摘要 | AI 输出摘要 | 人工修改内容 | 是否采纳 | 存在的问题 | 后续优化建议 |
|------|------------|------------|------------|------------|---------|-----------|------------|
| E3-08 | 按方案 A 实施重构 | 要求 AI 按照方案 A 对 TaskMapper 进行重构：① 创建 DomainFactory ② 创建 FilterMapper ③ 简化 TaskMapper ④ 更新 TaskApplicationService ⑤ 更新 barrel export ⑥ 拆分测试文件 | 完成全部 6 步重构：新建 2 个文件、修改 4 个文件。TaskMapper 从 5 个职责缩减为 1 个（仅保留 toDTO / dueReminderToDTO）。FilterMapper 用注册表替代 `as` 强转。DomainFactory 集中值对象创建。测试文件从 1 个拆分为 3 个（TaskMapper.test / FilterMapper.test / DomainFactory.test） | 修复测试导入路径（domain 类型应从 domain/index 导入而非 application/index） | 是 | ① 新建的 DomainFactory.test.ts 错误地从 application/index 导入领域类型 ② FilterMapper.test.ts 中 import 路径正确但需验证 | 实施重构后应运行全部测试确保回退安全 |

---

## 测试验证阶段

| 编号 | Prompt 目标 | Prompt 摘要 | AI 输出摘要 | 人工修改内容 | 是否采纳 | 存在的问题 | 后续优化建议 |
|------|------------|------------|------------|------------|---------|-----------|------------|
| E3-09 | 执行全部测试 | 要求 AI 重新执行全部测试验证重构的正确性 | 运行 `npm test`，18 个测试文件 279 个测试用例全部通过，耗时 1.32s | 无 | 是 | 无 | — |

---

## 实验 3 总结

| 指标 | 数值 |
|------|------|
| Prompt 总数 | 9 个 |
| 涉及阶段 | 代码审查 / 重构方案设计 / 测试补充 / 方案实施 / 测试验证 |
| 新增文档 | `docs/code-review-software-construction.md`、`docs/refactoring-taskmapper-plans.md` |
| 新增源文件 | `src/application/factory/DomainFactory.ts`、`src/application/mapper/FilterMapper.ts` |
| 新增测试文件 | 7 个（UserId / TaskListId / User / ProgressApplicationService / TaskMapper 精简 + FilterMapper + DomainFactory） |
| 测试增长 | 220 → 279（+59 个用例） |
| 测试通过率 | 100%（18 文件 279 用例全部通过） |
| 重构原则 | SRP（TaskMapper 5 职责 → 1 职责）、OCP（FilterMapper 注册表替代 as 强转） |
| 使用设计模式 | Factory Method（DomainFactory）、Registry（VALID_SORT_FIELDS）、Separation of Concerns（模块拆分） |
