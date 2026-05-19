# StudyFlow

面向学生个人的学习任务管理系统。

## 项目目标

StudyFlow 帮助学生对学习任务进行管理，支持任务的创建、优先级分类、状态跟踪、截止时间提醒以及学习统计。

核心设计目标：

- **模块化** — 按领域驱动设计分层，每层职责清晰
- **易维护** — 依赖方向单向向内，新增功能不影响已有模块
- **易测试** — 领域层纯逻辑零外部依赖，通过依赖注入解耦基础设施
- **易扩展** — 新增任务状态只需修改枚举和流转表，无需改动业务逻辑

## 技术栈

| 工具 | 版本 | 用途 |
|------|------|------|
| Node.js | >= 20 | 运行环境 |
| TypeScript | ~5.8 | 类型检查 |
| Vitest | ^3.1 | 测试框架 |
| ESLint | ^9.24 | 代码规范 |
| Prettier | ^3.5 | 代码格式化 |
| tsx | ^4.19 | TypeScript 直接执行（开发模式） |

## 安装步骤

### 前置要求

- Node.js >= 20.0.0

### 安装

```bash
# 克隆仓库后进入目录
cd studyflow

# 安装依赖
npm install
```

## 运行方式

```bash
# 开发模式（tsx 直接执行 TypeScript）
npm run dev

# 编译为 JavaScript
npm run build

# 运行编译后的产物
npm start
```

运行 `npm run dev` 将启动 CLI 并输出示例数据：

```
=== StudyFlow ===
Created: Read Domain-Driven Design [todo]
Status → in_progress

Total tasks: 2
  - Sample: Setup project (todo, medium)
  - Read Domain-Driven Design (in_progress, medium)
```

## 测试方式

```bash
# 运行全部测试
npm test

# 监听模式（开发时使用）
npm run test:watch

# 覆盖率报告
npm run test:coverage
```

输出示例：

```
✓ test/unit/domain/value-object/TaskStatus.test.ts (10 tests)
✓ test/unit/domain/entity/Task.test.ts (47 tests)
✓ test/unit/domain/aggregate/TaskList.test.ts (22 tests)
✓ test/unit/application/service/TaskApplicationService.test.ts (26 tests)
...
Test Files  10 passed (10)
     Tests  146 passed (146)
```

### 其他命令

```bash
# 类型检查（不生成文件）
npm run typecheck

# 代码检查
npm run lint

# 格式化代码
npm run format

# 格式化检查
npm run format:check

# 清理编译产物
npm run clean
```

## 项目结构

```
studyflow/
├── src/
│   ├── domain/                    # 领域层（零外部依赖）
│   │   ├── entity/                # 实体 — User, Task
│   │   ├── aggregate/             # 聚合根 — TaskList
│   │   ├── value-object/          # 值对象 — TaskId, TaskName, Priority 等
│   │   ├── repository/            # 仓储接口定义
│   │   ├── provider/              # 外部服务接口（TimeProvider, IdGenerator）
│   │   └── error/                 # 领域异常基类
│   ├── application/               # 应用层（用例编排）
│   │   ├── service/               # 应用服务
│   │   ├── dto/                   # 数据传输对象
│   │   └── mapper/                # 领域对象 ↔ DTO 映射
│   ├── infrastructure/            # 基础设施层（技术实现）
│   │   ├── repository/            # 仓储实现 — InMemory, JSON 文件
│   │   └── provider/              # 时间、ID 生成器的具体实现
│   └── interfaces/                # 接口层（CLI）
│       └── cli/                   # CLI 应用组合入口
├── test/                          # 测试目录
│   └── unit/
│       ├── domain/
│       │   ├── entity/
│       │   ├── value-object/
│       │   └── aggregate/
│       └── application/
│           └── service/
├── docs/                          # 文档
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── eslint.config.js
└── .prettierrc
```

## 模块职责说明

### Domain（领域层）

领域层是系统的核心，不依赖任何外部库或框架。它表达业务概念并执行业务规则。

| 模块 | 职责 |
|------|------|
| `entity/Task.ts` | 任务实体，封装状态迁移、截止时间校验、优先级变更等业务规则 |
| `aggregate/TaskList.ts` | 聚合根，提供添加/删除/查询/统计/提醒扫描的完整操作入口 |
| `value-object/*.ts` | 值对象，每个类在构造时完成参数校验，确保无效状态无法被表示 |
| `repository/*.ts` | 仓储接口，定义持久化契约，由基础设施层实现 |
| `provider/*.ts` | 外部服务接口，抽象时间获取和 ID 生成 |

**约束**：domain 层禁止 import 任何其他层或第三方库。

### Application（应用层）

应用层编排领域对象完成具体用例。

| 模块 | 职责 |
|------|------|
| `service/TaskApplicationService.ts` | 接收 DTO、调用 TaskList 聚合根、协调 Repository 持久化 |
| `mapper/TaskMapper.ts` | 领域对象与 DTO 之间的转换 |

### Infrastructure（基础设施层）

基础设施层实现 domain 层定义的接口。

| 模块 | 职责 |
|------|------|
| `repository/InMemoryTaskListRepository.ts` | 内存实现，用于测试 |
| `repository/JsonFileTaskListRepository.ts` | JSON 文件持久化 |
| `provider/SystemTimeProvider.ts` | 返回系统当前时间 |
| `provider/CryptoIdGenerator.ts` | 使用 `crypto.randomUUID()` 生成 UUID |

### Interfaces（接口层）

接口层是用户与系统的交互边界。

| 模块 | 职责 |
|------|------|
| `cli/CliApp.ts` | 组合根，组装所有依赖并启动 CLI |

### 层间依赖规则

```
interfaces → application → domain ← infrastructure
```

- domain 层不依赖任何其他层
- application 层只依赖 domain 层
- infrastructure 层实现 domain 层接口
- interfaces 层可依赖 application 和 domain 层

## 测试策略

测试按"测试金字塔"组织：

```
       ╱  E2E（计划中）      ╲
      ╱                       ╲
     ╱  Integration（计划中）   ╲
    ╱                           ╲
   ╱  Unit（146+ tests）         ╲
  ╱  value-object, entity,        ╲
 ╱   aggregate, application         ╲
```

当前测试覆盖以下维度：

- **值对象验证**：每个值对象的构造约束、边界条件（名称长度、UUID 格式、优先级范围）
- **状态机验证**：全部合法流转路径、全部非法路径、终态不可变性、失败回滚
- **聚合操作验证**：添加/删除/查询/筛选/排序组合、统计计算
- **截止时间验证**：未来时间可设置、过去时间拒绝、边界（now + 1ms）、null 清除
- **应用服务编排验证**：用 InMemoryRepository mock 验证完整用例流程

## 后续扩展方向

| 场景 | 改动范围 | 说明 |
|------|---------|------|
| 新增任务状态 | `domain/value-object/TaskStatus.ts` + 流转表 | 无需改动其他层 |
| 新增优先级等级 | `domain/value-object/Priority.ts` | 只需改枚举定义 |
| 增加 Web 界面 | `interfaces/` 下新增 `http/` 目录 | domain/application 不变 |
| SQLite 存储 | `infrastructure/repository/` 新增实现 | domain 接口不变 |
| 添加标签功能 | `domain/value-object/Tag.ts` + Task 新增字段 | 展示层只需加渲染 |
| 守护进程提醒 | `interfaces/` 新增 `daemon/` 目录 | domain 层已提供 checkReminders |
| 多用户支持 | 启用 User 实体 + 用户仓储 | 领域模型已预留 UserId 引用 |
