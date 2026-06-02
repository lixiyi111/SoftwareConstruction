# TaskMapper 重构方案对比

> 针对的问题领域：`src/application/mapper/TaskMapper.ts`
> 违反原则：单一职责原则（SRP）+ 开闭原则（OCP）
> 评审参考：`docs/code-review-software-construction.md` 第 4.1 节、第 5 节

---

## 问题回顾

`TaskMapper` 当前同时承担了 **5 种不相关的映射职责**：

| 方法 | 职责 | 使用方 |
|------|------|--------|
| `toDTO(task)` | Task 实体 → TaskDTO | `TaskApplicationService` 中 6 处 |
| `dueReminderToDTO(reminder)` | DueReminder → DueReminderDTO | `TaskApplicationService.checkReminders()` |
| `toFilter(filterDTO)` | TaskFilterDTO → 领域层 filter/sort | `TaskApplicationService.listTasks()` |
| `toDomainValues(dto)` | 原始 DTO → 领域值对象 | `TaskApplicationService.createTask()` |
| `toTaskId/toTaskStatus/toPriority` | string → 值对象工厂 | 虽未使用，暴露在接口中 |

**违反 OCP 的表现：**
- 新增 Task 字段需要修改 `toDTO()` 和反序列化逻辑
- 新增提醒类型需要修改 `dueReminderToDTO()`（虽不直接涉及，但作为映射链的一部分）
- 新增排序字段需要修改 `toFilter()` 中的类型断言（`as TaskSort['field']`）
- 过滤条件到领域对象的转换依赖类型强转，无编译期保障

---

## 方案总览

| 维度 | 方案 A：低改动快速落地 | 方案 B：强扩展性清晰结构 |
|------|----------------------|------------------------|
| **核心设计模式** | Factory Method + Registry + Separation of Concerns | Strategy + Interface + DI + Registry |
| **改动文件数** | 4 个文件 | 8-10 个文件 |
| 是否破坏现有调用 | 否（向后兼容） | 是（需更新调用方） |
| 新增类型时改动点 | 1 处 | 0 处（注册即可） |
| 测试是否需重写 | 部分调整 | 需较大更新 |
| 实施周期 | 约 30 分钟 | 约 1-2 小时 |

---

## 方案 A：低改动、快速落地

### 核心思路

保留现有 `TaskMapper` 整体结构，将最明显的 SRP 违例拆出去，用**简单函数模块**替代类方法。不引入接口、不改变调用方式。

### 使用的设计模式

| 模式 | 是否使用 | 实现位置 | 说明 |
|------|---------|---------|------|
| **Factory Method（工厂方法）** | ✅ 使用 | `DomainFactory` | 将 `string → 值对象` 的创建逻辑集中到独立的工厂类中，调用者不再需要 `new TaskName()`、`new Description()` 等 |
| **Registry（注册表）** | ✅ 使用 | `FilterMapper.VALID_SORT_FIELDS` | 用 `Record<string, TaskSortField>` 替代 `as` 类型强转，新增排序字段只需添加注册项，非法字段名会抛异常 |
| **Separation of Concerns（关注点分离）** | ✅ 使用 | 整体架构 | 5 个职责 → 3 个独立模块各 1 个职责，每个模块只有一个变更理由 |
| **Strategy（策略模式）** | ❌ 未使用 | — | 方案 A 有意不使用策略模式。策略模式的核心是"定义算法族并让它们可互换"，当前项目只有一种映射逻辑、不需要运行时切换，策略模式会引入不必要的接口和间接层 |
| **Interface / DI（接口 + 依赖注入）** | ❌ 未使用 | — | 方案 A 有意不使用接口注入。使用静态方法而非实例方法，因为当前只有一个调用方（TaskApplicationService），接口的"可替换实现"价值未体现。改用接口需要修改构造签名并重建 CompositionRoot |

### 具体步骤

#### A1. 将值对象工厂方法独立为 `DomainFactory`（Factory Method 模式）

新建 `src/application/factory/DomainFactory.ts`：

```typescript
import { TaskName, Description, TaskId, TaskStatus, Priority } from '../../domain/index.js';

/**
 * 领域值对象工厂。
 * 职责：将原始类型（string, number 等）转换为领域值对象。
 * 这是唯一负责值对象创建逻辑的入口，便于统一验证规则。
 */
export class DomainFactory {
  static toTaskId(id: string): TaskId {
    return new TaskId(id);
  }

  static toTaskName(name: string): TaskName {
    return new TaskName(name);
  }

  static toDescription(description?: string): Description {
    return new Description(description ?? '');
  }

  static toTaskStatus(status: string): TaskStatus {
    return TaskStatus.fromString(status);
  }

  static toPriority(priority: string): Priority {
    return Priority.fromString(priority);
  }
}
```

**模式解读：** `DomainFactory` 是简化的 **Factory Method** 模式。它封装了"如何从原始类型构造值对象"的知识。调用者只告诉它"我要什么"，不需要知道构造细节（如 `new TaskName(name)` 会 trim、`new Description()` 会校验长度等）。

**改动效果：**
- `TaskMapper.toDomainValues()` 改为调用 `DomainFactory`
- 删除 `TaskMapper.toTaskId/toTaskStatus/toPriority`（未使用，直接移除；如需保留，委托给 DomainFactory）
- 未来值对象创建规则的变更只影响 `DomainFactory`，不影响映射逻辑

#### A2. 将过滤条件转换独立为 `FilterMapper`（Registry 模式）

新建 `src/application/mapper/FilterMapper.ts`：

```typescript
import { TaskStatus, Priority } from '../../domain/index.js';
import type { TaskFilter, TaskSort, TaskSortField, SortDirection } from '../../domain/aggregate/TaskList.js';
import type { TaskFilterDTO } from '../dto/TaskFilterDTO.js';

/**
 * FilterMapper 职责：DTO 过滤条件 → 领域层过滤条件。
 * 独立的原因：
 * 1. 过滤条件的映射逻辑变化与 Task 映射无关
 * 2. 后续可扩展为支持复杂过滤（多条件组合、全文搜索等）
 * 3. 类型转换集中管理，消除 as 强转
 */
export class FilterMapper {
  private static readonly VALID_SORT_FIELDS: Record<string, TaskSortField> = {
    createdAt: 'createdAt',
    deadline: 'deadline',
    priority: 'priority',
  };

  private static readonly VALID_SORT_DIRECTIONS: Record<string, SortDirection> = {
    asc: 'asc',
    desc: 'desc',
  };

  static toDomainFilter(filter: TaskFilterDTO): {
    filter?: TaskFilter;
    sort?: TaskSort;
  } {
    const domainFilter: TaskFilter = {};
    if (filter.status) {
      domainFilter.status = TaskStatus.fromString(filter.status);
    }
    if (filter.priority) {
      domainFilter.priority = Priority.fromString(filter.priority);
    }

    let sort: TaskSort | undefined;
    if (filter.sortField) {
      const field = FilterMapper.VALID_SORT_FIELDS[filter.sortField];
      if (!field) {
        throw new Error(`Invalid sort field: "${filter.sortField}"`);
      }
      const direction = filter.sortDirection
        ? (FilterMapper.VALID_SORT_DIRECTIONS[filter.sortDirection] ?? 'desc')
        : 'desc';
      sort = { field, direction };
    }

    return {
      filter: Object.keys(domainFilter).length > 0 ? domainFilter : undefined,
      sort,
    };
  }
}
```

**模式解读：** `VALID_SORT_FIELDS` 是极简的 **Registry（注册表）** 模式。它将"哪些排序字段合法"的知识集中到一个查找表中。原来的代码用 `as TaskSort['field']` 做类型强转，是在"骗"编译器——运行时传入 `"unknown_field"` 也能通过。注册表模式把运行时校验和类型安全结合起来：

```
重构前:  filter.sortField as TaskSort['field']   ← 运行时静默通过非法值
重构后:  VALID_SORT_FIELDS[filter.sortField]     ← 非法值返回 undefined → 抛异常
```

**改进点：**
- 用注册表 `VALID_SORT_FIELDS` 替代 `as` 类型强转，新增排序字段只需添加注册项
- 非法排序字段名会抛异常而非静默转型，类型安全提升
- 过滤映射逻辑独立演化

#### A3. 简化后的 TaskMapper（关注点分离）

`TaskMapper` 只保留 **实体 ↔ DTO** 的双向映射职责：

```typescript
import type { Task } from '../../domain/entity/Task.js';
import type { TaskDTO, DueReminderDTO } from '../dto/TaskDTO.js';
import type { DueReminder } from '../../domain/aggregate/TaskList.js';

/**
 * TaskMapper 职责（精简后）：
 * 只负责 Task 实体与 TaskDTO 之间的双向映射，
 * 以及 DueReminder → DueReminderDTO 的映射。
 */
export class TaskMapper {
  static toDTO(task: Task): TaskDTO {
    return {
      id: task.taskId.value,
      name: task.name.value,
      description: task.description.value,
      priority: task.priority.value,
      status: task.status.value,
      deadline: task.deadline?.toISOString() ?? null,
      reminderType: task.reminderPolicy.type,
      reminderLeadTime: task.reminderPolicy.leadTimeMinutes,
      createdAt: task.createdAt.toISOString(),
      updatedAt: task.updatedAt.toISOString(),
    };
  }

  static dueReminderToDTO(reminder: DueReminder): DueReminderDTO {
    return {
      taskId: reminder.taskId,
      taskName: reminder.taskName,
      reminderType: reminder.reminderType,
    };
  }
}
```

**模式解读：** 这一步是纯粹的 **Separation of Concerns（关注点分离）**。重构前 TaskMapper 的 5 个方法分属 3 类不同的变化原因：

| 变化原因 | 受影响的方法 | 重构后归属 |
|---------|------------|-----------|
| Task 字段变化 | `toDTO()` | `TaskMapper` ✅ |
| 过滤/排序规则变化 | `toFilter()` | `FilterMapper` ✅ |
| 值对象验证规则变化 | `toDomainValues()`, `toTaskId()`, 等 | `DomainFactory` ✅ |

现在每个模块只有一个"变更理由"，符合 SRP。

#### A4. 更新 TaskApplicationService 的调用

```typescript
import { TaskMapper } from '../mapper/TaskMapper.js';
import { FilterMapper } from '../mapper/FilterMapper.js';
import { DomainFactory } from '../factory/DomainFactory.js';

// createTask 中：
const { name, description } = DomainFactory.toTaskName(dto.name),
                             DomainFactory.toDescription(dto.description);
// 或保持解构方式：
const name = DomainFactory.toTaskName(dto.name);
const description = DomainFactory.toDescription(dto.description);

// listTasks 中：
const { filter: domainFilter, sort } = FilterMapper.toDomainFilter(filter ?? {});

// 其余 TaskMapper.toDTO / dueReminderToDTO 调用不变
```

### 方案 A 的 OCP 改进

| 新增需求 | 修改点 | 涉及文件 |
|---------|--------|---------|
| Task 新增字段 | `TaskMapper.toDTO()` + TaskDTO | 2 个 |
| 新增排序字段 | `FilterMapper.VALID_SORT_FIELDS` + `TaskList.findTasks` | 2 个 |
| 新增值对象类型 | `DomainFactory` 新增方法 | 1 个 |
| 新增值对象验证规则 | `DomainFactory` 内对应方法 | 1 个 |

### 方案 A 工作量

- 新建 `DomainFactory.ts`：约 25 行
- 新建 `FilterMapper.ts`：约 55 行
- 修改 `TaskMapper.ts`：删除约 40 行，保留约 30 行
- 修改 `TaskApplicationService.ts`：更新 2 个 import + 2 处调用
- 调整测试：`TaskApplicationService.test.ts` 更新 import

**总计：约 4 个文件，净增约 40 行代码**

---

## 方案 B：更强扩展性、结构更清晰

### 核心思路

定义映射器接口契约（ISP），每个映射职责对应一个独立的实现类，通过 DI 组合。引入序列化策略注册表，使新增类型无需修改映射器代码。

### 使用的设计模式

| 模式 | 是否使用 | 实现位置 | 说明 |
|------|---------|---------|------|
| **Strategy（策略）** | ✅ 使用 | `FieldSerializer` 接口 + 各实现 | 每种字段的序列化/反序列化逻辑封装为独立的策略实现，TaskEntityMapper 委托给策略，新增字段类型只需新增策略实现 + 注册 |
| **Interface Segregation（接口隔离）** | ✅ 使用 | `IMapper<T, R>` / `IBidirectionalMapper<T, R>` | 每个映射关系有独立的接口契约，调用方只依赖它需要的映射能力，不被迫依赖不用的方法 |
| **Dependency Injection（依赖注入）** | ✅ 使用 | TaskApplicationService 构造参数 | mapper 作为构造参数注入，而非在内部硬编码静态调用，方便替换和测试 |
| **Registry（注册表）** | ✅ 使用 | `SerializerRegistry` + `SortFieldRegistry` | 集中管理"有哪些字段序列化器"和"有哪些合法排序字段"，新增只需注册，不修改查询方 |
| **Factory Method（工厂方法）** | ✅ 使用 | `DomainFactory`（与方案 A 相同）| 值对象创建逻辑集中管理 |
| **Composition Root（组合根）** | ✅ 使用 | 新增 `CompositionRoot.ts` | 在应用入口统一装配所有依赖，避免业务代码直接实例化依赖

### 具体步骤

#### B1. 定义映射器接口

新建 `src/application/mapper/interfaces/IMapper.ts`：

```typescript
/**
 * 通用映射器接口。
 * 让每一对 (TSource, TTarget) 有独立的实现类，
 * 避免一个类堆积多种不相关的映射逻辑。
 */
export interface IMapper<TSource, TTarget> {
  toDTO(source: TSource): TTarget;
}

/**
 * 可反向映射的映射器接口（需要反序列化时使用）。
 */
export interface IBidirectionalMapper<TSource, TTarget>
  extends IMapper<TSource, TTarget> {
  toDomain(dto: TTarget): TSource;
}
```

#### B2. 分离为多个具体映射器

**`TaskEntityMapper`** — 只做 Task ↔ TaskDTO：

```typescript
import { Task } from '../../../domain/entity/Task.js';
import { TaskId, TaskName, Description, Priority, TaskStatus, ReminderPolicy } from '../../../domain/index.js';
import type { TaskDTO } from '../../dto/TaskDTO.js';
import type { IMapper } from './interfaces/IMapper.js';

export class TaskEntityMapper implements IMapper<Task, TaskDTO> {
  toDTO(task: Task): TaskDTO {
    return {
      id: task.taskId.value,
      name: task.name.value,
      description: task.description.value,
      priority: task.priority.value,
      status: task.status.value,
      deadline: task.deadline?.toISOString() ?? null,
      reminderType: task.reminderPolicy.type,
      reminderLeadTime: task.reminderPolicy.leadTimeMinutes,
      createdAt: task.createdAt.toISOString(),
      updatedAt: task.updatedAt.toISOString(),
    };
  }
}
```

**`DueReminderMapper`** — 只做 DueReminder ↔ DueReminderDTO：

```typescript
import type { DueReminder } from '../../../domain/aggregate/TaskList.js';
import type { DueReminderDTO } from '../../dto/TaskDTO.js';
import type { IMapper } from './interfaces/IMapper.js';

export class DueReminderMapper implements IMapper<DueReminder, DueReminderDTO> {
  toDTO(reminder: DueReminder): DueReminderDTO {
    return {
      taskId: reminder.taskId,
      taskName: reminder.taskName,
      reminderType: reminder.reminderType,
    };
  }
}
```

**`TaskFilterMapper`** — 与方案 A 类似，但设计为接口实现 + 可组合：

```typescript
import { TaskStatus, Priority } from '../../../domain/index.js';
import type { TaskFilter, TaskSort } from '../../../domain/aggregate/TaskList.js';
import type { TaskFilterDTO } from '../../dto/TaskFilterDTO.js';
import { SortFieldRegistry } from './SortFieldRegistry.js';

export class TaskFilterMapper {
  constructor(private readonly sortRegistry: SortFieldRegistry) {}

  toDomainFilter(dto: TaskFilterDTO): { filter?: TaskFilter; sort?: TaskSort } {
    // ... 实现，委托 sortRegistry 处理排序字段映射
  }
}
```

#### B3. 引入序列化策略注册表（OCP 核心改进）

新建 `src/application/mapper/registry/SerializerRegistry.ts`：

```typescript
/**
 * 可扩展的序列化器注册表。
 * 新增 Task 字段类型时，只需注册新的序列化器，
 * 无需修改 TaskEntityMapper。
 */
export interface FieldSerializer<T> {
  toDTO(value: T): unknown;
  fromDTO(value: unknown): T;
}

export class SerializerRegistry {
  private serializers = new Map<string, FieldSerializer<unknown>>();

  register<T>(fieldName: string, serializer: FieldSerializer<T>): void {
    this.serializers.set(fieldName, serializer as FieldSerializer<unknown>);
  }

  serialize(fieldName: string, value: unknown): unknown {
    const serializer = this.serializers.get(fieldName);
    if (!serializer) return value; // fallback: 原样返回
    return serializer.toDTO(value);
  }

  deserialize(fieldName: string, value: unknown): unknown {
    const serializer = this.serializers.get(fieldName);
    if (!serializer) return value;
    return serializer.fromDTO(value);
  }
}

// 预注册内建类型
export function createDefaultSerializerRegistry(): SerializerRegistry {
  const registry = new SerializerRegistry();

  registry.register('deadline', {
    toDTO: (v: Date | null) => v?.toISOString() ?? null,
    fromDTO: (v: unknown) => (v ? new Date(v as string) : null),
  });

  registry.register('reminderPolicy', {
    toDTO: (policy: { type: string; leadTimeMinutes: number | null }) => ({
      reminderType: policy.type,
      reminderLeadTime: policy.leadTimeMinutes,
    }),
    fromDTO: (v: unknown) => v, // 简化示例
  });

  return registry;
}
```

**核心价值：** 新增字段类型（如 `tags: Tag[]`）时：
1. 实现对应的 `FieldSerializer`
2. 调用 `registry.register('tags', tagSerializer)`
3. `TaskEntityMapper` 代码无需修改 ✅

#### B4. 排序字段注册表

新建 `src/application/mapper/registry/SortFieldRegistry.ts`：

```typescript
import type { TaskSortField, SortDirection } from '../../../domain/aggregate/TaskList.js';

export type SortFieldValidator = (field: string) => TaskSortField | undefined;

/**
 * 排序字段注册表。
 * 新增排序字段只需注册，无需修改 FilterMapper 代码。
 */
export class SortFieldRegistry {
  private validFields = new Map<string, TaskSortField>();

  register(field: TaskSortField): void {
    this.validFields.set(field, field);
  }

  validate(field: string): TaskSortField | undefined {
    return this.validFields.get(field);
  }

  getValidSortDirections(): Record<string, SortDirection> {
    return { asc: 'asc', desc: 'desc' };
  }
}

export function createDefaultSortFieldRegistry(): SortFieldRegistry {
  const registry = new SortFieldRegistry();
  registry.register('createdAt');
  registry.register('deadline');
  registry.register('priority');
  return registry;
}
```

#### B5. 通过 DI 组合

```typescript
// 在 CompositionRoot 中装配：
const serializerRegistry = createDefaultSerializerRegistry();
const sortRegistry = createDefaultSortFieldRegistry();

const taskMapper = new TaskEntityMapper(serializerRegistry);
const reminderMapper = new DueReminderMapper();
const filterMapper = new TaskFilterMapper(sortRegistry);

const taskService = new TaskApplicationService(
  repo,
  timeProvider,
  idGenerator,
  taskMapper,     // 注入 mapper 替代静态调用
  reminderMapper,
  filterMapper,
);
```

### 方案 B 的 OCP 改进

| 新增需求 | 修改点 | 涉及文件 |
|---------|--------|---------|
| Task 新增字段 | 实现 `FieldSerializer` + 注册 | 2 个（无需改 mapper） |
| 新增排序字段 | `SortFieldRegistry.register()` | 1 个（无需改 mapper） |
| 新增提醒类型 | 实现新的策略类 + 注册 | 2 个（无需改 mapper） |
| 新增值对象 | 实现新 mapper（实现 `IMapper` 接口） | 1 个（新增类） |
| 改变映射逻辑 | 修改对应的 mapper 实现类 | 1 个 |

### 方案 B 工作量

- 新建 `interfaces/IMapper.ts`：约 15 行
- 新建 `interfaces/IBidirectionalMapper.ts`：约 8 行
- 新建 `TaskEntityMapper.ts`：约 35 行
- 新建 `DueReminderMapper.ts`：约 20 行
- 新建 `TaskFilterMapper.ts`：约 50 行
- 新建 `registry/SerializerRegistry.ts`：约 60 行
- 新建 `registry/SortFieldRegistry.ts`：约 35 行
- 新建 `factory/DomainFactory.ts`：约 30 行
- 删除或简化 `TaskMapper.ts`
- 修改 `TaskApplicationService.ts`：接受注入，替换静态调用
- 修改 `TaskApplicationService.test.ts`：更新 mock 方式
- 新增 `CompositionRoot.ts` 或修改 `CliApp.ts`

**总计：约 8-10 个文件，净增约 200 行代码**

---

## 方案 A 的优缺点

### 优点

| # | 优点 | 说明 |
|---|------|------|
| 1 | **零破坏性** | 不改变现有调用签名，TaskApplicationService 只换 import 不换调用方式 |
| 2 | **落地快** | 约 30 分钟完成，改动集中在 4 个文件 |
| 3 | **学习成本低** | 纯函数模块 + 静态方法，和重构前风格一致，新人无缝理解 |
| 4 | **SRP 彻底解决** | 5 个职责 → 3 个独立模块各 1 个职责，职责边界清晰 |
| 5 | **测试调整量小** | 只需更新 import 路径，不用重写 mock |
| 6 | **OCP 局部改善** | 排序字段用注册表替代 `as` 强转，新增排序字段只需添加注册项 |
| 7 | **过度工程风险低** | 当前项目规模下，函数模块化恰到好处 |

### 缺点

| # | 缺点 | 说明 |
|---|------|------|
| 1 | **仍用静态方法** | 无法通过接口注入替换实现，单元测试需 mock 静态方法（Vitest 中可行但不如接口方便） |
| 2 | **TaskMapper 仍有 OCP 问题** | 新增 Task 字段仍需修改 `TaskMapper.toDTO()` 方法体 |
| 3 | **无序列化策略抽象** | deadline/reminderPolicy 等特殊类型的序列化逻辑硬编码在 `toDTO()` 中，新增类型需改方法体 |
| 4 | **不支持多版本 DTO** | 无法同时维持 TaskDTO v1/v2 两种映射 |
| 5 | **模块间无契约约束** | `FilterMapper` / `DomainFactory` 是平级模块，没有接口定义它们"应该提供什么能力" |

---

## 方案 B 的优缺点

### 优点

| # | 优点 | 说明 |
|---|------|------|
| 1 | **OCP 彻底遵循** | 新增 Task 字段只需注册 `FieldSerializer`，`TaskEntityMapper` 代码无需修改 |
| 2 | **接口契约清晰** | `IMapper<TSource, TTarget>` 定义了映射器的"是什么"，每个实现只关注"怎么做" |
| 3 | **天然可 mock** | 接口 + DI 注入，单元测试可轻松替换任意 mapper 实现 |
| 4 | **支持多版本** | 不同版本的映射器实现不同 `IMapper` 接口，通过 DI 组合 |
| 5 | **序列化策略可复用** | `SerializerRegistry` 可在不同 mapper 间共享，deadline 序列化逻辑写一次处处用 |
| 6 | **排序字段完全解耦** | `SortFieldRegistry` 独立维护，`FilterMapper` 无需知道有哪些排序字段 |
| 7 | **遵循依赖倒置** | 高层（ApplicationService）依赖接口（IMapper），而非具体实现类 |

### 缺点

| # | 缺点 | 说明 |
|---|------|------|
| 1 | **过度工程风险高** | 项目当前规模（TaskMapper 约 85 行）下，接口/DI/注册表框架可能"杀鸡用牛刀" |
| 2 | **破坏性改动** | 调用方需改为实例注入，TaskApplicationService 构造签名需变更，现有测试需重写 |
| 3 | **落地成本高** | 8-10 个文件，约 200 行新增代码，1-2 小时工时 |
| 4 | **学习曲线陡峭** | 新人需理解接口泛型、DI 容器、注册表模式、序列化策略等多层抽象 |
| 5 | **过度设计可能** | 当前只在一个地方调用 mapper（TaskApplicationService），接口替换性的价值未体现 |
| 6 | **测试复杂度增加** | 需要为注册表、序列化器编写独立测试，测试数量翻倍 |
| 7 | **组合根膨胀** | 所有 mapper 都需在 CompositionRoot 中显式装配，代码量增加 |

---

## 方案对比总表

| 对比维度 | 方案 A（低改动快速落地） | 方案 B（强扩展性清晰结构） |
|---------|:----------------------:|:------------------------:|
| **核心策略** | 函数模块化 + 注册表 | 接口契约 + DI + 策略注册表 |
| **改动文件数** | 4 个 | 8-10 个 |
| **新增代码量** | ~40 行 | ~200 行 |
| **实施工时** | ~30 分钟 | ~1-2 小时 |
| **破坏现有代码** | ❌ 否（向后兼容） | ✅ 是（调用签名变更） |

### SRP 满足度

| 评估项 | 方案 A | 方案 B |
|--------|:-----:|:------:|
| TaskMapper 职责数 | 1 个（实体 ↔ DTO） | 由 2 个独立类分担 |
| 过滤映射独立性 | ✅ FilterMapper 独立 | ✅ FilterMapper 独立 |
| 值对象创建独立性 | ✅ DomainFactory 独立 | ✅ DomainFactory 独立 |
| 模块间契约 | 无接口约束 | `IMapper` 接口约束 |
| **综合评分** | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ |

### OCP 满足度

| 扩展场景 | 方案 A（改几处） | 方案 B（改几处） |
|---------|:--------------:|:--------------:|
| Task 新增字段 | 改 `TaskMapper.toDTO()`（1 处） | 注册 `FieldSerializer`（1 处，不改 mapper） |
| 新增排序字段 | 添加注册项（1 处） | `SortFieldRegistry.register()`（1 处） |
| 新增 DTO 类型 | 新增 mapper 函数（1 处） | 实现 `IMapper` 接口（1 处） |
| 替换映射策略 | ❌ 不支持 | ✅ 替换 DI 实现类 |
| **综合评分** | ⭐⭐⭐ | ⭐⭐⭐⭐⭐ |

### 落地成本对比

| 成本项 | 方案 A | 方案 B |
|--------|:-----:|:------:|
| 新增文件数 | 2 个 | 6-8 个 |
| 修改文件数 | 2 个 | 4-5 个 |
| 测试调整 | 更新 import | 重写 mock + 注册表测试 |
| 学习曲线 | 低（函数式，直白） | 中（接口 + DI + 注册表） |
| **综合评分** | ⭐⭐⭐⭐⭐（成本低） | ⭐⭐（成本高） |

### 长期维护对比

| 维护场景 | 方案 A | 方案 B |
|---------|:-----:|:------:|
| 1 年内新增 2 个字段 | 改 1 处 `toDTO()` | 注册 2 次 `FieldSerializer` |
| 1 年内新增 3 种提醒类型 | 不影响 mapper | 不影响 mapper |
| 新人接手 | 容易理解（函数模块） | 需理解接口 + DI + 注册表 |
| 单元测试 mock 便利性 | 静态方法，可测 | 接口注入，天然可 mock |
| 过度工程风险 | ✅ 低 | ⚠️ 中等 |
| **综合评分** | ⭐⭐⭐⭐ | ⭐⭐⭐

---

## 模式对照总表

| 设计模式 | 方案 A | 方案 B | 差异说明 |
|---------|:-----:|:------:|---------|
| **Factory Method（工厂方法）** | ✅ `DomainFactory` | ✅ `DomainFactory` | 两方案相同，都是将值对象创建逻辑集中到工厂 |
| **Registry（注册表）** | ✅ `VALID_SORT_FIELDS` | ✅ `SerializerRegistry` + `SortFieldRegistry` | 方案 A 只有排序字段注册表（硬编码 Record）；方案 B 将其提升为独立类，且增加了序列化策略注册表 |
| **Separation of Concerns（关注点分离）** | ✅ 3 个模块各 1 职责 | ✅ 更多细粒度模块 | 方案 A 的函数模块化已满足 SRP；方案 B 更进一步，每个映射器有独立类 |
| **Strategy（策略）** | ❌ 不使用 | ✅ `FieldSerializer` | 方案 A 的序列化逻辑硬编码在 `toDTO()` 中；方案 B 用策略模式将其外置，新增字段类型无需改 mapper |
| **Interface（接口契约）** | ❌ 不使用 | ✅ `IMapper<T, R>` | 方案 A 用静态方法无接口；方案 B 用泛型接口定义契约，支持多版本和 mock |
| **Dependency Injection（依赖注入）** | ❌ 不使用 | ✅ 构造注入 | 方案 A 保持静态调用；方案 B 改为实例注入，可替换实现 |
| **Composition Root（组合根）** | ❌ 不需要 | ✅ 独立装配层 | 方案 A 改动小，不需要组合根；方案 B 所有依赖都需显式装配 |
| **Interface Segregation（接口隔离）** | ❌ 不需要 | ✅ 细粒度接口 | 方案 B 为不同映射关系定义独立的接口，调用方只依赖所需能力 |

---

## 推荐策略

### 短期（本周内）：采用方案 A

```
TaskMapper ← 减少为 1 个职责 + 值对象工厂剥离 + 过滤映射剥离
```

理由：
1. 项目当前规模小（`TaskMapper` 约 85 行），方案 B 的接口/DI/注册表框架显得过度
2. 方案 A 已解决最核心的 SRP 问题，将 5 个职责减为 1 个
3. 零破坏性改动，现有测试只需更新 import
4. 实施时间约 30 分钟

### 中期（项目规模扩大后）：演进到方案 B

当项目出现以下 **任一信号** 时，值得升级到方案 B：

1. Task 字段超过 15 个（需要序列化策略管理）
2. 出现第 3 个 mapper 使用者（当前只有 TaskApplicationService）
3. 需要支持 TaskDTO 的多个版本（v1/v2）
4. 映射逻辑需要独立测试和 mock

---

## 附录：方案 A 完整代码变更对照

### 变更前 | 变更后

```typescript
// 变更前：TaskMapper 承担 5 个职责
// 变更后：TaskMapper 只做 Task 映射

// ── TaskMapper ──────────────────────
// 保留：
//   toDTO()          → Task → TaskDTO
//   dueReminderToDTO() → DueReminder → DueReminderDTO
// 移除：
//   toDomainValues() → 移到 DomainFactory
//   toFilter()       → 移到 FilterMapper
//   toTaskId()       → 移到 DomainFactory (未使用，直接删除)
//   toTaskStatus()   → 移到 DomainFactory (未使用，直接删除)
//   toPriority()     → 移到 DomainFactory (未使用，直接删除)
```

### 文件清单

| 操作 | 文件 |
|------|------|
| ✏️ 修改 | `src/application/mapper/TaskMapper.ts` |
| 🆕 新建 | `src/application/factory/DomainFactory.ts` |
| 🆕 新建 | `src/application/mapper/FilterMapper.ts` |
| ✏️ 修改 | `src/application/service/TaskApplicationService.ts` |
| ✏️ 修改 | `src/application/index.ts`（导出新类） |
| ✏️ 修改 | `test/unit/application/service/TaskApplicationService.test.ts`（更新 import） |
