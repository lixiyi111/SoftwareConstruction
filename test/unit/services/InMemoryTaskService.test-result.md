# InMemoryTaskService 测试运行报告

> 运行时间：2026-05-26
> 测试框架：Vitest v3.2.4
> 测试文件：`test/unit/services/InMemoryTaskService.test.ts`

---

## 总体结果

| 结果 | 数量 |
|------|------|
| 总测试数 | 74 |
| 通过 | 50 |
| 失败 | 24 |
| 通过率 | 67.6% |

---

## 按方法统计

| 方法 | 通过 | 失败 | 通过率 |
|------|------|------|--------|
| `createTask` | 15 | 10 | 60.0% |
| `completeTask` | 11 | 2 | 84.6% |
| `listTasksByPriority` | 10 | 5 | 66.7% |
| `listDueTasks` | 14 | 7 | 66.7% |

---

## 失败用例完整清单

### `createTask` — 非法输入（10 个失败）

所有输入校验均缺失。当前实现不对 `createTask` 做任何参数校验。

| # | 完整测试名称 | 期望 | 实际 |
|---|-------------|------|------|
| 1 | `createTask > 非法输入 > should throw when title is empty string` | 抛异常 | 正常创建 |
| 2 | `createTask > 非法输入 > should throw when title is blank` | 抛异常 | 正常创建 |
| 3 | `createTask > 非法输入 > should throw when title is null` | 抛异常 | 正常创建 |
| 4 | `createTask > 非法输入 > should throw when title is undefined` | 抛异常 | 正常创建 |
| 5 | `createTask > 非法输入 > should throw when userId is empty string` | 抛异常 | 正常创建 |
| 6 | `createTask > 非法输入 > should throw when userId is null` | 抛异常 | 正常创建 |
| 7 | `createTask > 非法输入 > should throw when userId is undefined` | 抛异常 | 正常创建 |
| 8 | `createTask > 非法输入 > should throw when priority is invalid enum value` | 抛异常 | 正常创建 |
| 9 | `createTask > 非法输入 > should throw when priority is null` | 抛异常 | 正常创建 |
| 10 | `createTask > 非法输入 > should throw when priority is undefined` | 抛异常 | 正常创建 |

### `completeTask` — 重复完成未拦截（2 个失败）

当前实现不检查任务是否已为 COMPLETED 状态，再次调用 `completeTask` 时静默成功。

| # | 完整测试名称 | 期望 | 实际 |
|---|-------------|------|------|
| 11 | `completeTask > 边界条件 > should throw when completing an already completed task` | 抛异常 | 状态不变 |
| 12 | `completeTask > 状态转换 > should reject COMPLETED → COMPLETED transition` | 抛异常 | 状态不变 |

### `listTasksByPriority` — 排序语义错误（1 个失败）

当前实现使用 `b.priority.localeCompare(a.priority)` 做字母序排序，但 Priority 枚举的字母序与业务优先级语义不一致：

```text
Expected: [HIGH, MEDIUM, LOW]   (业务优先级降序)
Received: [MEDIUM, LOW, HIGH]   (字母序降序)
```

| 排序方式 | 结果 |
|----------|------|
| 字母升序 | HIGH → LOW → MEDIUM |
| 字母降序（当前实现） | MEDIUM → LOW → HIGH |
| **业务降序（契约要求）** | **HIGH → MEDIUM → LOW** |

| # | 完整测试名称 |
|---|-------------|
| 13 | `listTasksByPriority > 正常路径 > should return tasks sorted by priority descending: HIGH → MEDIUM → LOW` |

### `listTasksByPriority` — 非法输入（3 个失败）

| # | 完整测试名称 | 期望 | 实际 |
|---|-------------|------|------|
| 14 | `listTasksByPriority > 非法输入 > should throw when userId is empty string` | 抛异常 | 返回结果 |
| 15 | `listTasksByPriority > 非法输入 > should throw when userId is null` | 抛异常 | 返回结果 |
| 16 | `listTasksByPriority > 非法输入 > should throw when userId is undefined` | 抛异常 | 返回结果 |

### `listTasksByPriority` — 快照隔离失败（1 个失败）

返回的数组元素与内部 Map 是同一对象引用。外部修改元素会污染内部存储：

```text
Expected: "Original"
Received: "Hacked"
```

| # | 完整测试名称 |
|---|-------------|
| 17 | `listTasksByPriority > 业务不变量 > should not allow external modification to affect internal storage` |

### `listDueTasks` — 非法输入（6 个失败）

| # | 完整测试名称 | 期望 | 实际 |
|---|-------------|------|------|
| 18 | `listDueTasks > 非法输入 > should throw when userId is empty string` | 抛异常 | 返回结果 |
| 19 | `listDueTasks > 非法输入 > should throw when userId is null` | 抛异常 | 返回结果 |
| 20 | `listDueTasks > 非法输入 > should throw when userId is undefined` | 抛异常 | 返回结果 |
| 21 | `listDueTasks > 非法输入 > should throw when date is Invalid Date` | 抛异常 | 返回结果 |
| 22 | `listDueTasks > 非法输入 > should throw when date is null` | 抛异常 | 返回结果 |
| 23 | `listDueTasks > 非法输入 > should throw when date is undefined` | 抛异常 | 返回结果 |

### `listDueTasks` — 快照隔离失败（1 个失败）

与 `listTasksByPriority` 相同，返回对象引用而非快照。

```text
Expected: "Test Task"
Received: "Hacked"
```

| # | 完整测试名称 |
|---|-------------|
| 24 | `listDueTasks > 业务不变量 > should not allow external modification to affect internal storage` |

---

## 失败分布总览

```
createTask        ██████████░░░░░░░░░░  10/25  failed  (输入校验全部缺失)
completeTask      ██░░░░░░░░░░░░░░░░░░   2/13  failed  (未拦截重复complete)
listTasksByPri    █████░░░░░░░░░░░░░░░   5/15  failed  (排序+校验+快照)
listDueTasks      ███████░░░░░░░░░░░░░   7/21  failed  (校验+快照)
```

---

## 失败根因分类

| 类别 | 失败数 | 涉及测试 |
|------|--------|----------|
| 缺少输入校验 | 19 | #1–#10, #14–#16, #18–#23 |
| 未拦截至状态转换 | 2 | #11, #12 |
| 排序逻辑错误 | 1 | #13 |
| 返回引用非快照 | 2 | #17, #24 |

---

## 通过用例概览（50 个）

全部通过用例集中在 **正常路径** 和 **边界条件** 类别：

| 类别 | createTask | completeTask | listTasksByPriority | listDueTasks |
|------|-----------|-------------|--------------------|-------------|
| 正常路径 | 7/7 | 3/3 | 2/3 | 3/3 |
| 边界条件 | 5/5 | 2/4 | 5/5 | 7/7 |
| 状态转换 | 1/1 | 1/3 | — | — |
| 业务不变量 | 2/3 | 1/1 | 2/3 | 4/5 |

---

## 总结

当前实现仅覆盖**正常路径**（全部通过），但**契约防御**（输入校验、状态转换拦截）和**副作用控制**（快照隔离）均未实现。24 个失败用例中：

- 19 个属于输入校验（实现未对参数做任何防御性检查）
- 2 个属于状态转换（重复 complete 未拦截）
- 2 个属于快照隔离（返回内部引用）
- 1 个属于排序错误（字母序替代语义序）
