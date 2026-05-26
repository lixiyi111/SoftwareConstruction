# InMemoryTaskService 单元测试点清单

> 基于 `interfaces/TaskService.ts` 接口定义与 `docs/contract-spec.md` 契约规约

---

## `createTask`

### 正常路径
- 传入完整合法参数（title、priority=MEDIUM、userId、dueDate），返回的 Task 含非空 id
- 返回的 Task.status 为 `TODO`
- 返回的 Task.createdAt 位于调用前后时间戳之间
- 不传 dueDate，返回的 Task.dueDate 为 `undefined`
- priority 分别传入 LOW / MEDIUM / HIGH，三种均能正确创建

### 非法输入
- title 为空字符串 `""` → 抛出异常
- title 为纯空格 `"   "` → 抛出异常
- title 为 `null` / `undefined` → 抛出异常
- userId 为空字符串 → 抛出异常
- userId 为 `null` / `undefined` → 抛出异常
- priority 为非枚举值 → 抛出异常
- priority 为 `null` / `undefined` → 抛出异常

### 边界条件
- title 为 1 个字符（最短合法值）
- title 为极大长度（如 10000 字符）
- dueDate 为过去日期（如 1970-01-01）
- dueDate 为 `null`（显式 null 与 undefined 的行为差异）
- 连续创建 N 个任务，所有 id 不重复

### 状态转换
- 新创建任务的状态恒为 `TODO`，不受传入参数影响

### 业务不变量
- 创建后，系统中 Task 总数 +1
- 新创建的任务可通过后续操作查询到（`listTasksByPriority`、`listDueTasks`）
- 不同 userId 创建的任务互不干扰

---

## `completeTask`

### 正常路径
- 对 `TODO` 任务调用 complete → status 变为 `COMPLETED`
- 完成前后，id / title / userId / priority / createdAt / dueDate 均不变
- 完成一个任务后，该任务仍出现在查询结果中（不删除）

### 非法输入
- taskId 为空字符串 → 抛出异常
- taskId 为 `null` / `undefined` → 抛出异常
- taskId 格式合法但不存在对应任务 → 抛出异常

### 边界条件
- 系统中唯一任务调用 complete
- 大量任务中仅完成一个，其他不受影响
- 对已 `COMPLETED` 的任务再次调用 complete → 抛出异常

### 状态转换
- `TODO → COMPLETED`（合法路径）
- `COMPLETED → COMPLETED`（非法，需抛出异常）
- 当前无 `startTask`／`IN_PROGRESS` 路径，不做测试

### 业务不变量
- complete 不影响系统内任务总数
- complete 不修改其他任务的状态
- 已完成任务的 dueDate 等字段不变

---

## `listTasksByPriority`

### 正常路径
- 用户有 HIGH/MEDIUM/LOW 三类任务 → 返回顺序为 HIGH → MEDIUM → LOW
- 用户仅有单个任务 → 返回数组长度为 1
- 同优先级任务保持原有插入顺序（稳定排序）

### 非法输入
- userId 为空字符串 → 抛出异常
- userId 为 `null` / `undefined` → 抛出异常

### 边界条件
- 该用户无任务 → 返回空数组 `[]`
- 该用户有 10000+ 条任务，确认时限内返回
- 所有任务优先级相同 → 按插入顺序返回
- 系统内存在其他用户的任务 → 结果中不含
- 包含 `COMPLETED` 任务 → 全部返回（不按状态过滤）

### 业务不变量
- 返回数组长度 = 该用户任务总数
- 返回数组中每个 `userId` 均等于入参
- 外部修改返回数组不影响存储

---

## `listDueTasks`

### 正常路径
- 有任务的 dueDate < date → 出现在结果中
- 有任务的 dueDate 精确等于 date → 出现在结果中（`<=`）
- 有多个到期任务 → 全部返回

### 非法输入
- userId 为空字符串 → 抛出异常
- userId 为 `null` / `undefined` → 抛出异常
- date 为 `Invalid Date`（如 `new Date("bad")`）→ 抛出异常
- date 为 `null` / `undefined` → 抛出异常

### 边界条件
- 该用户无任何任务 → 返回空数组
- 所有任务的 dueDate 均 > date → 返回空数组
- 所有任务均无 dueDate → 返回空数组
- date 为 `new Date(0)`（纪元起始）
- date 为 2100-01-01（极远未来）
- dueDate 与 date 毫秒级相等
- 不同用户有相同 dueDate 的任务 → 只返回本用户的

### 业务不变量
- 返回数组 `userId` 均等于入参
- 返回数组每个元素 `dueDate` 均非 `undefined`
- 返回数组每个元素 `dueDate <= date`
- 外部修改返回数组不影响存储
- 已完成的任务因 dueDate 匹配仍可出现在结果中（到期与完成是正交维度）
