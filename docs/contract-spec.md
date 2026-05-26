# TaskService 契约规约

> 基于 `interfaces/TaskService.ts` 接口定义

---

## `createTask(input: CreateTaskCommand): Task`

### 前置条件
- `input.title` 不能为空字符串或纯空白
- `input.priority` 必须是 `Priority` 枚举的合法值（LOW / MEDIUM / HIGH）
- `input.userId` 不能为空字符串

### 后置条件
- 返回的 `Task` 对象拥有唯一的 `id`（非空字符串）
- 返回的 `Task.status` 为 `TaskStatus.TODO`
- 返回的 `Task.createdAt` 为调用时刻的时间
- 若 `input.dueDate` 有传入，返回的 `Task.dueDate` 与之相等
- 任务已持久化到存储中（可通过 `id` 查询到）

### 异常条件
- `input.title` 为空/空白 → 抛出异常
- `input.priority` 为非法值 → 抛出异常
- `input.userId` 为空 → 抛出异常
- `input.dueDate` 为过去日期（业务可选）→ 可选择抛出异常

### 边界情况
- `title` 为超长文本（如 1000 字符）
- `priority` 为 HIGH / LOW 边界枚举值
- `dueDate` 不传 → 返回的 Task 中 `dueDate` 为 `undefined`
- `dueDate` 为 `null`
- 连续创建大量任务，确认 id 唯一性

---

## `completeTask(taskId: string): Task`

### 前置条件
- `taskId` 不能为空字符串
- 指定 `taskId` 的任务必须已存在
- 指定任务当前的 `status` 不能是 `COMPLETED`

### 后置条件
- 返回的 `Task.status` 变为 `TaskStatus.COMPLETED`
- 返回的 `Task` 其他字段（id / title / userId / priority / createdAt / dueDate）保持不变
- 存储中该任务的状态已被更新

### 异常条件
- `taskId` 为空 → 抛出异常
- `taskId` 对应的任务不存在 → 抛出异常
- 任务当前 `status` 已经是 `COMPLETED` → 抛出异常

### 边界情况
- `taskId` 格式合法但对应任务不存在
- 对 `TODO` 状态的任务执行 complete（正常路径）
- 对已经 `COMPLETED` 的任务再次调用 complete
- 若将来支持 `startTask`，需确认 complete 是否允许从 TODO 直接跳转

---

## `listTasksByPriority(userId: string): Task[]`

### 前置条件
- `userId` 不能为空字符串

### 后置条件
- 返回数组中所有任务的 `userId` 均等于入参 `userId`
- 返回数组按优先级降序排列（HIGH → MEDIUM → LOW）
- 返回数组不含已删除的任务（如果有删除功能）
- 返回的数组是快照（外部修改不影响存储）

### 异常条件
- `userId` 为空 → 抛出异常

### 边界情况
- 该用户没有任何任务 → 返回空数组 `[]`
- 该用户有大量任务（如 10000+）
- 该用户只有单一优先级的任务
- 系统中存在其他用户的任务（确认不会混入）
- 所有任务优先级相同（确认排序稳定性）

---

## `listDueTasks(userId: string, date: Date): Task[]`

### 前置条件
- `userId` 不能为空字符串
- `date` 必须是合法的 `Date` 对象（不能是 `Invalid Date`）

### 后置条件
- 返回数组中所有任务的 `userId` 均等于入参 `userId`
- 返回数组中所有任务 `dueDate` 不为 `undefined`
- 返回数组中所有任务 `dueDate <= date`（含等于）
- 返回数组是快照

### 异常条件
- `userId` 为空 → 抛出异常
- `date` 为 `Invalid Date` → 抛出异常

### 边界情况
- 该用户没有任何到期任务 → 返回空数组 `[]`
- 所有任务的 `dueDate` 均晚于入参 `date` → 返回空数组
- 该用户所有任务均未设置 `dueDate` → 返回空数组
- `date` 为 `new Date(0)`（纪元起始时间）
- `date` 为未来很远的时间（如 2100 年）
- `dueDate` 精确等于 `date`（时间精度与 `<=` 语义）
- 一个任务刚好在 `date` 当天到期（时区边界）
