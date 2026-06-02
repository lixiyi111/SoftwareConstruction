# StudyFlow 软件构造评审报告

> 评审日期：2026-06-02
> 评审范围：`src/`（DDD 版本）及测试代码
> 评审重点：可扩展性、可测试性、SOLID 原则、重构方向

---

## 目录

1. [整体评价](#1-整体评价)
2. [可扩展性问题](#2-可扩展性问题)
3. [可测试性问题](#3-可测试性问题)
4. [违反单一职责原则的部分](#4-违反单一职责原则的部分)
5. [违反开闭原则的部分](#5-违反开闭原则的部分)
6. [其他设计问题](#6-其他设计问题)
7. [重构方向与建议](#7-重构方向与建议)
8. [总结优先级](#8-总结优先级)

---

## 1. 整体评价

项目整体采用 DDD 分层架构，领域层做到了零外部依赖，依赖注入使得基础设施可替换，代码结构清晰。但在**可扩展性**、**测试精确性**和**原则遵守**上存在若干值得改进的问题。以下按主题展开。

---

## 2. 可扩展性问题

### 2.1 应用层硬编码单聚合 ID

**位置：** `src/application/service/TaskApplicationService.ts` 第 136-137 行

```typescript
private getDefaultList() {
  return this.getListOrThrow(new TaskListId('00000000-0000-0000-0000-000000000001'));
}
```

同样的问题存在于 `ProgressApplicationService.ts` 第 12-14 行。

**问题：** 两个应用服务都将 TaskListId 硬编码为一个固定 UUID。如果需要支持多任务列表（如多用户或多项目场景），必须修改应用服务代码。现有的 `createTask` 虽然接收 `taskListId` 参数，但内部仍然调用 `getDefaultList()` 获取聚合根。

**影响：** 从单用户到多用户的扩展需要重构应用服务，违背了"对扩展开放"的设计目标。

### 2.2 状态机扩展需要修改多处

**位置：** `src/domain/value-object/TaskStatus.ts`

添加一个新的状态（如 `"blocked"`）需要同时修改：
1. `StatusType` 联合类型（第 3 行）
2. `TRANSITIONS` 映射表（第 7-12 行）
3. 新增静态工厂方法（如 `static blocked()`）
4. `fromString()` 的 switch 分支（第 34-46 行）
5. 所有涉及状态判断的外部代码（例如测试中硬编码的合法路径）

**根因：** 状态定义为枚举式的联合类型 + switch 模式匹配，没有配置化或注册机制。

### 2.3 新提醒类型需要在两个地方添加分支

**位置：** `src/domain/value-object/ReminderPolicy.ts` + `src/application/service/TaskApplicationService.ts`

添加一个新的提醒类型 `"daily"` 需要在以下两处添加分支逻辑：

- `TaskApplicationService.setReminder()` 第 101-113 行 — switch 语句决定创建何种策略
- `ReminderPolicy` 类本身 — 新增静态工厂方法和 `isDue()` 逻辑

**问题：** 提醒类型的分发逻辑在应用层重复了一次，新增类型必须同时修改应用层和领域层，两者耦合。

### 2.4 JsonFileTaskListRepository 的 delete 语义错误

**位置：** `src/infrastructure/repository/JsonFileTaskListRepository.ts` 第 46-49 行

```typescript
delete(_id: TaskListId): void {
  writeFileSync(this.filePath, '', 'utf-8');
}
```

**问题：** 该方法将文件内容清空，而不是清除指定 ID 的 TaskList。由于该实现假定只有一个任务列表，若未来扩展为多列表，该方法语义完全不正确。此外，清空文件后再次 `findById` 会返回 `null`，但文件并非合法的空 JSON，后续写入时会工作，但读取会直接返回 `null`，状态不一致。

### 2.5 缺少事件机制支持跨关注点扩展

**当前状态：** 所有操作都是直接的方法调用+立即持久化。没有领域事件机制。

**问题：** 若要添加以下功能，都需要修改现有代码：
- 操作审计日志（记录每次状态变更）
- 通知推送（任务完成时发通知）
- 与外部系统同步

没有事件总线，这些横切关注点无法以插件方式接入。

---

## 3. 可测试性问题

### 3.1 Task 实体中 updatedAt 使用 new Date() 绕过抽象

**位置：** `src/domain/entity/Task.ts` 第 59、60、67、68、72、73、77、78、82、83、87、88 行

```typescript
transitionStatus(target: TaskStatus): void {
  this._status = this._status.transitionTo(target);
  this._updatedAt = new Date();  // ← 直接调用 new Date()
}
```

每个 mutation 方法都使用 `new Date()` 设置 `_updatedAt`。

**问题：** 领域层其他部分已经引入了 `TimeProvider` 抽象来获取时间（用于 `setDeadline` 的验证），但 `updatedAt` 的时间戳却直接依赖系统时钟。这导致：

1. 测试中无法精确断言 `updatedAt` 的值，只能用 `greaterThanOrEqual` 做近似断言
2. 测试依赖于时间流逝，可能出现毫秒级别的竞态
3. 违反了已建立的抽象一致性（领域层不应直接依赖系统时间）

**证据：** 测试代码中的回避策略（`Task.test.ts` 第 244 行）：

```typescript
// We can't mock Date in a simple way here, but we can verify the
// monotonic invariant: updatedAt should never be before the old value.
expect(t.updatedAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
```

### 3.2 Task 实体构造器参数过多

**位置：** `src/domain/entity/Task.ts` 第 14-24 行

```typescript
constructor(
  private readonly _taskId: TaskId,
  private _name: TaskName,
  private _description: Description,
  private _priority: Priority,
  private _status: TaskStatus,
  private _deadline: Date | null,
  private _reminderPolicy: ReminderPolicy,
  private readonly _createdAt: Date,
  private _updatedAt: Date,
) {}
```

**问题：** 9 个构造参数导致：
1. 每个测试必须通过 `makeTask()` 辅助函数才能简洁构造（测试中确实引入了该辅助函数，但这本身就是"构造太复杂"的信号）
2. 新增字段必须修改构造器签名和所有调用点
3. 参数顺序耦合 — 调用者必须记住 9 个参数的正确顺序

Builder 模式或参数对象模式可以解决此问题。

### 3.3 ProgressApplicationService 无测试覆盖

**位置：** `src/application/service/ProgressApplicationService.ts`

**问题：** 该服务有独立的业务逻辑（处理 TaskList 不存在的情况，返回全零报告），但完全没有单元测试。测试目录中没有对应的 `ProgressApplicationService.test.ts`。

### 3.4 User 实体无测试且未使用

**位置：** `src/domain/entity/User.ts` + `src/domain/repository/UserRepository.ts`

**问题：** `User` 实体和 `UserRepository` 接口是项目中的"死代码"——它们被定义、导出，但没有在任何地方被使用或测试。这会误导后续开发者，也可能在重构时被忽略而留下隐患。

### 3.5 CliApp 不可测试

**位置：** `src/interfaces/cli/CliApp.ts`

**问题：** `CliApp` 的 `run()` 方法直接调用 `console.log` 输出并硬编码了所有依赖的实例化。无法对其输出进行单元测试，也无法在不修改源码的情况下替换依赖。它同时承担了"组合根"和"演示脚本"两种角色，违反了单一职责。

### 3.6 InMemoryTaskListRepository.clear() 不在接口中

**位置：** `src/infrastructure/repository/InMemoryTaskListRepository.ts` 第 22-24 行

```typescript
clear(): void {
  this.store.clear();
}
```

**问题：** `clear()` 是测试中非常有用的方法，但它不在 `TaskListRepository` 接口中定义。测试中如果需要重置状态，无法通过接口统一调用，只能向下转型或直接操作具体实现类。

---

## 4. 违反单一职责原则的部分

### 4.1 TaskMapper 承担了多种映射职责

**位置：** `src/application/mapper/TaskMapper.ts`

当前 `TaskMapper` 负责以下不相关的转换：

| 方法 | 职责 |
|------|------|
| `toDTO()` | Task 实体 → TaskDTO |
| `toFilter()` | TaskFilterDTO → 领域层的 filter/sort |
| `dueReminderToDTO()` | DueReminder → DueReminderDTO |
| `toDomainValues()` | 原始 DTO 字段 → 值对象 |
| `toTaskId()` | string → TaskId |
| `toTaskStatus()` | string → TaskStatus |
| `toPriority()` | string → Priority |

**问题：** 一个类同时负责实体映射、过滤条件映射、提醒映射和值对象工厂方法。这导致：
- 类缺乏内聚的主题
- 任何映射变化都需修改此类
- 无法单独替换某类映射策略

**建议拆分：**
- `TaskMapper` — 仅负责 Task ↔ TaskDTO 的双向映射
- `FilterMapper` — DTO 过滤条件 ↔ 领域层过滤条件
- 值对象工厂方法应放在各值对象自身的 `fromString()` 或移到独立的 `DomainFactory` 中（目前 `toTaskId`/`toTaskStatus`/`toPriority` 与值对象现有的 `fromString()` 重复）

### 4.2 CliApp 同时是组合根和演示脚本

**位置：** `src/interfaces/cli/CliApp.ts`

当前职责：
1. **组合根** — 实例化所有依赖并将它们装配在一起
2. **演示执行器** — 包含种子数据逻辑和示范操作序列
3. **输出格式化** — 直接使用 `console.log` 格式化输出

**问题：** 这三个职责的变化频率和原因不同：
- 组合根：当依赖关系变化时（如更换仓储实现）
- 演示逻辑：当需要展示不同功能时
- 输出格式：当需要变更展示方式时（如改为 JSON 输出）

将它们合并在一个类中导致任何一类变化都需要修改同一个文件。

### 4.3 TaskApplicationService 的事务边界隐式

**位置：** `src/application/service/TaskApplicationService.ts`

**问题：** 每个 public 方法都在操作结束后立即调用 `this.taskListRepo.save(taskList)`。事务边界是隐式的，且与业务逻辑混在一起。如果未来需要支持：
- 工作单元（Unit of Work）模式
- 批量操作
- 事务回滚

当前设计需要修改每个方法。

---

## 5. 违反开闭原则的部分

### 5.1 TaskList.findTasks 的排序不可扩展

**位置：** `src/domain/aggregate/TaskList.ts` 第 91-108 行

```typescript
switch (sort.field) {
  case 'createdAt':
    cmp = a.createdAt.getTime() - b.createdAt.getTime();
    break;
  case 'deadline': { ... }
  case 'priority':
    cmp = a.priority.rank - b.priority.rank;
    break;
}
```

**问题：** 新增排序字段需要修改 `switch` 语句，且排序逻辑与查询逻辑耦合在同一个方法中。

**改进方向：** 策略模式 — 为每个排序字段定义一个 `Comparator` 策略，新增字段只需添加新策略实现。

### 5.2 TaskStatus.fromString 使用 switch 语句

**位置：** `src/domain/value-object/TaskStatus.ts` 第 33-46 行

```typescript
static fromString(s: string): TaskStatus {
  switch (s) {
    case 'todo': return TaskStatus.todo();
    case 'in_progress': return TaskStatus.inProgress();
    case 'done': return TaskStatus.done();
    case 'cancelled': return TaskStatus.cancelled();
    default: throw new DomainError(`Invalid status: "${s}"`);
  }
}
```

**问题：** 新增状态需要在此处添加分支。可以用注册表模式替代——将状态名到工厂函数的映射外置。

### 5.3 ReminderPolicy 的 isDue 逻辑使用 if-else 链

**位置：** `src/domain/value-object/ReminderPolicy.ts` 第 34-44 行

```typescript
isDue(taskDeadline: Date | null, now: Date): boolean {
  if (this._type === 'none') { return false; }
  if (this._type === 'at_deadline') { return now >= taskDeadline; }
  const triggerTime = new Date(
    taskDeadline.getTime() - this._leadTimeMinutes! * 60 * 1000,
  );
  return now >= triggerTime;
}
```

**问题：** 新增提醒类型需要修改此方法的 if-else 链。可以采用策略模式：每个提醒类型实现自己的 `isDue()` 逻辑。

---

## 6. 其他设计问题

### 6.1 原始类型迷恋

- **deadline 字段**：`Task` 中的 `_deadline: Date | null` 是原始类型。若将 Deadline 封装为值对象，可以携带"是否过期"、"距离截止还有多久"等行为
- **User 的 name 字段**：`string` 类型，没有像 TaskName 那样进行约束验证
- **TaskId/TaskListId/UserId 代码重复**：三个类结构完全相同，仅类名不同。可以用泛型 `Id<T>` 提取公共基类

### 6.2 Task 构造器默认值缺失

创建 Task 时，调用者必须显式传递 `Priority.default()`、`TaskStatus.todo()`、`ReminderPolicy.none()` 等默认值。如果使用参数对象（Parameter Object）模式，可以在参数对象的工厂方法中设置默认值。

### 6.3 领域层 index.ts 过度导出类型和类

**位置：** `src/domain/index.ts`

```typescript
export type { TaskFilter, TaskSort, TaskSortField, SortDirection, DueReminder } from './aggregate/TaskList.js';
export type { TaskListRepository } from './repository/TaskListRepository.js';
export type { UserRepository } from './repository/UserRepository.js';
export type { TimeProvider } from './provider/TimeProvider.js';
export type { IdGenerator } from './provider/IdGenerator.js';
```

**问题：** 领域层的 barrel export 导出了仓储接口、服务接口等，这些是领域层定义的"契约"，导出本身合理。但同时也导出了 `ProgressReportData`、`ReminderType`、`PriorityLevel`、`StatusType` 等辅助类型。这会增加领域层的公共 API 表面积，使未来重构更困难。

### 6.4 JsonFileTaskListRepository 的反序列化耦合了 ReminderPolicy 创建逻辑

**位置：** `src/infrastructure/repository/JsonFileTaskListRepository.ts` 第 86-90 行

```typescript
t.reminderType === 'none'
  ? ReminderPolicy.none()
  : t.reminderType === 'at_deadline'
    ? ReminderPolicy.atDeadline()
    : ReminderPolicy.before(t.reminderLeadTime!)
```

**问题：** 三元表达式链与 `ReminderPolicy` 创建逻辑重复。如果新增提醒类型，需要在此处和 `TaskApplicationService.setReminder()` 两处添加分支。

### 6.5 缺少日志和错误处理策略

整个项目没有任何日志记录机制。`DomainError` 被抛出后，由调用方处理。当前没有：
- 错误码或错误分类
- 结构化的错误响应
- 日志记录（调试或审计目的）

---

## 7. 重构方向与建议

以下按优先级从高到低排列。

### 7.1 高优先级（直接影响可测试性和扩展性）

#### 7.1.1 将 TimeProvider 注入 Task 实体

**问题：** `updatedAt = new Date()` 绕过了已存在的 `TimeProvider` 抽象。

**方案：** Task 实体接受 `TimeProvider` 作为构造参数或方法参数：

```typescript
// 方案 A：方法注入（保持实体可构造简单）
transitionStatus(target: TaskStatus, timeProvider?: TimeProvider): void {
  this._status = this._status.transitionTo(target);
  this._updatedAt = (timeProvider ?? new SystemTimeProvider()).now();
}

// 方案 B：构造注入（更彻底）
constructor(..., private readonly _timeProvider: TimeProvider) { ... }
```

方案 A 改动最小，且向后兼容。

#### 7.1.2 提取排序策略

**问题：** `TaskList.findTasks()` 的 switch 语句不可扩展。

**方案：** 使用策略模式：

```typescript
type TaskComparator = (a: Task, b: Task) => number;

const SORT_STRATEGIES: Record<string, TaskComparator> = {
  createdAt: (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
  deadline: (a, b) => (a.deadline?.getTime() ?? Infinity) - (b.deadline?.getTime() ?? Infinity),
  priority: (a, b) => a.priority.rank - b.priority.rank,
};

// findTasks 中只需：
const comparator = sort ? SORT_STRATEGIES[sort.field] : undefined;
if (comparator) result.sort((a, b) => sort.direction === 'desc' ? -comparator(a, b) : comparator(a, b));
```

新增排序字段只需向注册表中添加一项，无需修改 `findTasks` 方法。

#### 7.1.3 为应用层添加多聚合支持

**问题：** 应用服务硬编码了 TaskListId。

**方案：** 将 `taskListId` 提升为应用服务的构造参数或每个方法的必传参数：

```typescript
export class TaskApplicationService {
  createTask(dto: CreateTaskDTO): TaskDTO {
    const listId = new TaskListId(dto.taskListId);  // 已支持
    // ...
  }

  // 所有其他方法也需要接受 listId 参数
  transitionStatus(taskListId: string, taskId: string, targetStatus: string): TaskDTO {
    const list = this.getListOrThrow(new TaskListId(taskListId));
    // ...
  }
}
```

注意这是一个 breaking change，需要同步更新 CliApp 和测试代码。

### 7.2 中优先级（改善可维护性）

#### 7.2.1 采用 Builder 模式简化 Task 构造

```typescript
class TaskBuilder {
  private taskId?: TaskId;
  private name?: TaskName;
  private description = new Description('');
  private priority = Priority.default();
  private status = TaskStatus.todo();
  private deadline: Date | null = null;
  private reminderPolicy = ReminderPolicy.none();
  private createdAt = new Date();
  private updatedAt = new Date();

  withId(id: TaskId): this { this.taskId = id; return this; }
  withName(name: TaskName): this { this.name = name; return this; }
  // ...

  build(): Task {
    if (!this.taskId) throw new Error('taskId is required');
    if (!this.name) throw new Error('name is required');
    return new Task(
      this.taskId, this.name, this.description, this.priority,
      this.status, this.deadline, this.reminderPolicy,
      this.createdAt, this.updatedAt,
    );
  }
}
```

测试中的 `makeTask()` 辅助函数也可以改为使用 Builder。

#### 7.2.2 使用策略模式重构 ReminderPolicy

```typescript
interface ReminderStrategy {
  isDue(deadline: Date | null, now: Date): boolean;
}

class NoneReminder implements ReminderStrategy {
  isDue(): boolean { return false; }
}

class AtDeadlineReminder implements ReminderStrategy {
  isDue(deadline: Date | null, now: Date): boolean {
    return deadline !== null && now >= deadline;
  }
}

class BeforeReminder implements ReminderStrategy {
  constructor(private readonly leadTimeMinutes: number) {}
  isDue(deadline: Date | null, now: Date): boolean {
    if (deadline === null) return false;
    return now >= new Date(deadline.getTime() - this.leadTimeMinutes * 60000);
  }
}

export class ReminderPolicy {
  private constructor(
    private readonly strategy: ReminderStrategy,
    private readonly _type: ReminderType,
    private readonly _leadTimeMinutes: number | null,
  ) {}

  isDue(deadline: Date | null, now: Date): boolean {
    return this.strategy.isDue(deadline, now);
  }
}
```

这样新增提醒类型只需新增策略实现，无需修改现有代码。

#### 7.2.3 为重复的 UUID 值对象提取泛型基类

```typescript
export class UUIDValueObject {
  constructor(protected readonly _value: string) {
    if (!UUID_REGEX.test(_value)) {
      throw new DomainError(`Invalid UUID format: "${_value}"`);
    }
  }
  get value(): string { return this._value; }
  equals(other: UUIDValueObject): boolean {
    return this._value === other._value;
  }
}

export class TaskId extends UUIDValueObject {
  constructor(value: string) { super(value); }
}
export class TaskListId extends UUIDValueObject {
  constructor(value: string) { super(value); }
}
export class UserId extends UUIDValueObject {
  constructor(value: string) { super(value); }
}
```

减少 70% 的重复代码。

### 7.3 低优先级（"锦上添花"类改进）

#### 7.3.1 分离 CliApp 职责

将当前 `CliApp` 拆分为：

1. **`CompositionRoot.ts`** — 负责依赖装配，返回装配好的 `TaskApplicationService` 和 `ProgressApplicationService`
2. **`DemoRunner.ts`** — 负责种子数据 + 演示执行
3. **`CliApp.ts`** — 协调以上两者，处理 CLI 参数和输出

#### 7.3.2 提取 Deadline 值对象

将 `Date | null` 封装为 `Deadline` 值对象，携带"是否过期"、"剩余时间"等行为：

```typescript
class Deadline {
  constructor(private readonly _value: Date | null) {}
  get value(): Date | null { return this._value; }

  isOverdue(now: Date): boolean {
    return this._value !== null && this._value < now;
  }

  remaining(now: Date): number | null {
    return this._value !== null ? this._value.getTime() - now.getTime() : null;
  }

  isBefore(date: Date): boolean {
    return this._value !== null && this._value < date;
  }
}
```

#### 7.3.3 引入领域事件机制

```typescript
interface DomainEvent {
  occurredAt: Date;
}

class TaskStatusChanged implements DomainEvent {
  constructor(
    readonly taskId: string,
    readonly from: string,
    readonly to: string,
    readonly occurredAt: Date,
  ) {}
}

interface EventBus {
  publish(event: DomainEvent): void;
  subscribe<T extends DomainEvent>(eventType: string, handler: (event: T) => void): void;
}
```

为未来添加审计日志、通知推送等横切关注点提供扩展点。

#### 7.3.4 为测试添加 ProgressApplicationService 和 User 测试

ProgressApplicationService 测试要点：
- TaskList 存在时返回正确统计
- TaskList 不存在时返回全零
- 有数据变化时统计实时反映

User 实体测试要点：
- 构造时 field 正确赋值
- `createdAt` 不可变

---

## 8. 总结优先级

| 优先级 | 问题 | 影响 | 预估工作量 |
|--------|------|------|-----------|
| 🔴 P0 | `updatedAt` 使用 `new Date()` 绕过抽象 | 测试精确性、抽象一致性 | 小（3-5 处修改） |
| 🔴 P0 | 排序不可扩展（switch 语句） | 违反 OCP | 小（提取策略注册表） |
| 🔴 P0 | ProgressApplicationService 无测试 | 测试盲区 | 小（1 个测试文件） |
| 🟡 P1 | 应用层硬编码 TaskListId | 多用户扩展阻塞 | 中（多方法签名修改） |
| 🟡 P1 | ReminderPolicy 分支逻辑在两层重复 | 新增提醒类型需改 2 处 | 中（策略模式重构） |
| 🟡 P1 | Task 构造器参数过多（9 个） | 可读性、可维护性 | 中（引入 Builder） |
| 🟡 P1 | TaskMapper 单一职责偏离 | 维护性 | 小（拆分为多个 mapper） |
| 🟡 P1 | 三个 UUID 值对象代码重复 | 维护性 | 小（泛型提取） |
| 🟢 P2 | CliApp 不可测试且多职责 | 可测试性 | 中（拆分为 2-3 个类） |
| 🟢 P2 | deadline 为原始类型 | 领域表达能力 | 中（封装为值对象） |
| 🟢 P2 | User 实体死代码 | 误导性 | 小（补充测试或移除） |
| 🟢 P2 | 缺少领域事件机制 | 横切关注点扩展 | 大（引入 EventBus） |
| 🟢 P2 | 缺少日志策略 | 可观测性 | 中（引入 Logger 接口） |

---

## 附录：各文件中的问题密度统计

| 文件 | LOC | 发现问题数 | 关键问题 |
|------|-----|-----------|---------|
| `src/domain/entity/Task.ts` | 90 | 3 | updatedAt 未抽象、参数过多、deadline 原始类型 |
| `src/domain/aggregate/TaskList.ts` | 132 | 1 | 排序不可扩展 |
| `src/domain/value-object/TaskStatus.ts` | 69 | 1 | 扩展需改多处 |
| `src/domain/value-object/ReminderPolicy.ts` | 50 | 1 | isDue if-else 链 |
| `src/application/mapper/TaskMapper.ts` | 84 | 1 | 多职责混合 |
| `src/application/service/TaskApplicationService.ts` | 146 | 2 | TaskListId 硬编码、提醒分发重复 |
| `src/application/service/ProgressApplicationService.ts` | 28 | 2 | TaskListId 硬编码、无测试 |
| `src/infrastructure/repository/JsonFileTaskListRepository.ts` | 99 | 1 | delete 语义错误、反序列化分支重复 |
| `src/interfaces/cli/CliApp.ts` | 68 | 2 | 多职责混合、不可测试 |
| `src/domain/entity/User.ts` | 21 | 1 | 无测试且未使用 |
| `src/domain/value-object/TaskId/TaskListId/UserId` | 各 19 | 1 | 代码重复（3 个文件） |
