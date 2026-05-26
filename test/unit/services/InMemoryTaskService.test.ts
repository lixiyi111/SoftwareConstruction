import { describe, it, expect, beforeEach } from 'vitest'
import { InMemoryTaskService } from '../../../services/InMemoryTaskService'
import { Priority } from '../../../models/Priority'
import { TaskStatus } from '../../../models/TaskStatus'
import type { CreateTaskCommand } from '../../../interfaces/TaskService'

function validCmd(overrides?: Partial<CreateTaskCommand>): CreateTaskCommand {
  return {
    title: 'Test Task',
    userId: 'user-1',
    priority: Priority.MEDIUM,
    ...overrides,
  }
}

describe('InMemoryTaskService', () => {
  let service: InMemoryTaskService

  beforeEach(() => {
    service = new InMemoryTaskService()
  })

  describe('createTask', () => {
    describe('正常路径', () => {
      it('should return a task with non-empty id when given valid input', () => {
        const task = service.createTask(validCmd())
        expect(task.id).toBeDefined()
        expect(task.id).not.toBe('')
      })

      it('should set initial status to TODO', () => {
        const task = service.createTask(validCmd())
        expect(task.status).toBe(TaskStatus.TODO)
      })

      it('should set createdAt within invocation time range', () => {
        const before = new Date()
        const task = service.createTask(validCmd())
        const after = new Date()
        expect(task.createdAt.getTime()).toBeGreaterThanOrEqual(before.getTime())
        expect(task.createdAt.getTime()).toBeLessThanOrEqual(after.getTime())
      })

      it('should set dueDate to undefined when not provided', () => {
        const task = service.createTask(validCmd({ dueDate: undefined }))
        expect(task.dueDate).toBeUndefined()
      })

      it('should create task with LOW priority', () => {
        const task = service.createTask(validCmd({ priority: Priority.LOW }))
        expect(task.priority).toBe(Priority.LOW)
      })

      it('should create task with MEDIUM priority', () => {
        const task = service.createTask(validCmd({ priority: Priority.MEDIUM }))
        expect(task.priority).toBe(Priority.MEDIUM)
      })

      it('should create task with HIGH priority', () => {
        const task = service.createTask(validCmd({ priority: Priority.HIGH }))
        expect(task.priority).toBe(Priority.HIGH)
      })
    })

    describe('非法输入', () => {
      it('should throw when title is empty string', () => {
        expect(() => service.createTask(validCmd({ title: '' }))).toThrow()
      })

      it('should throw when title is blank', () => {
        expect(() => service.createTask(validCmd({ title: '   ' }))).toThrow()
      })

      it('should throw when title is null', () => {
        expect(() => service.createTask(validCmd({ title: null as any }))).toThrow()
      })

      it('should throw when title is undefined', () => {
        expect(() => service.createTask(validCmd({ title: undefined as any }))).toThrow()
      })

      it('should throw when userId is empty string', () => {
        expect(() => service.createTask(validCmd({ userId: '' }))).toThrow()
      })

      it('should throw when userId is null', () => {
        expect(() => service.createTask(validCmd({ userId: null as any }))).toThrow()
      })

      it('should throw when userId is undefined', () => {
        expect(() => service.createTask(validCmd({ userId: undefined as any }))).toThrow()
      })

      it('should throw when priority is invalid enum value', () => {
        expect(() =>
          service.createTask(validCmd({ priority: 'INVALID' as Priority })),
        ).toThrow()
      })

      it('should throw when priority is null', () => {
        expect(() =>
          service.createTask(validCmd({ priority: null as any })),
        ).toThrow()
      })

      it('should throw when priority is undefined', () => {
        expect(() =>
          service.createTask(validCmd({ priority: undefined as any })),
        ).toThrow()
      })
    })

    describe('边界条件', () => {
      it('should create task with single-character title', () => {
        const task = service.createTask(validCmd({ title: 'a' }))
        expect(task.title).toBe('a')
      })

      it('should create task with extremely long title', () => {
        const longTitle = 'x'.repeat(10000)
        const task = service.createTask(validCmd({ title: longTitle }))
        expect(task.title).toBe(longTitle)
      })

      it('should create task with past dueDate', () => {
        const past = new Date('2000-01-01')
        const task = service.createTask(validCmd({ dueDate: past }))
        expect(task.dueDate).toEqual(past)
      })

      it('should treat null dueDate same as undefined', () => {
        const task = service.createTask(validCmd({ dueDate: null as any }))
        expect(task.dueDate).toBeNull()
      })

      it('should generate unique ids for consecutive creations', () => {
        const ids = new Set<string>()
        for (let i = 0; i < 1000; i++) {
          const task = service.createTask(validCmd())
          ids.add(task.id)
        }
        expect(ids.size).toBe(1000)
      })
    })

    describe('状态转换', () => {
      it('should always set initial status to TODO regardless of input', () => {
        const task = service.createTask(validCmd())
        expect(task.status).toBe(TaskStatus.TODO)
      })
    })

    describe('业务不变量', () => {
      it('should increase retrievable task count by one after each creation', () => {
        expect(service.listTasksByPriority('user-1')).toHaveLength(0)
        service.createTask(validCmd())
        expect(service.listTasksByPriority('user-1')).toHaveLength(1)
        service.createTask(validCmd())
        expect(service.listTasksByPriority('user-1')).toHaveLength(2)
      })

      it('should make created task queryable via listTasksByPriority', () => {
        const task = service.createTask(validCmd({ title: 'Find Me' }))
        const results = service.listTasksByPriority('user-1')
        expect(results.find((t) => t.id === task.id)).toBeDefined()
      })

      it('should isolate tasks by different userId', () => {
        service.createTask(validCmd({ userId: 'user-a' }))
        service.createTask(validCmd({ userId: 'user-b' }))
        service.createTask(validCmd({ userId: 'user-a' }))
        expect(service.listTasksByPriority('user-a')).toHaveLength(2)
        expect(service.listTasksByPriority('user-b')).toHaveLength(1)
      })
    })
  })

  describe('completeTask', () => {
    describe('正常路径', () => {
      it('should change status from TODO to COMPLETED', () => {
        const task = service.createTask(validCmd())
        const completed = service.completeTask(task.id)
        expect(completed.status).toBe(TaskStatus.COMPLETED)
      })

      it('should preserve id, title, userId, priority, createdAt and dueDate after completion', () => {
        const cmd = validCmd({
          title: 'Preserve Test',
          priority: Priority.HIGH,
          dueDate: new Date('2026-12-31'),
        })
        const task = service.createTask(cmd)
        const snapshot = { ...task, dueDate: new Date(task.dueDate!.getTime()) }

        service.completeTask(task.id)

        expect(task.id).toBe(snapshot.id)
        expect(task.title).toBe(snapshot.title)
        expect(task.userId).toBe(snapshot.userId)
        expect(task.priority).toBe(snapshot.priority)
        expect(task.createdAt.getTime()).toBe(snapshot.createdAt.getTime())
        expect(task.dueDate!.getTime()).toBe(snapshot.dueDate!.getTime())
      })

      it('should keep completed task in query results', () => {
        const task = service.createTask(validCmd())
        service.completeTask(task.id)
        const results = service.listTasksByPriority('user-1')
        expect(results.find((t) => t.id === task.id)).toBeDefined()
      })
    })

    describe('非法输入', () => {
      it('should throw when taskId is empty string', () => {
        expect(() => service.completeTask('')).toThrow()
      })

      it('should throw when taskId is null', () => {
        expect(() => service.completeTask(null as any)).toThrow()
      })

      it('should throw when taskId is undefined', () => {
        expect(() => service.completeTask(undefined as any)).toThrow()
      })

      it('should throw when taskId does not match any existing task', () => {
        expect(() => service.completeTask('non-existent-id')).toThrow()
      })
    })

    describe('边界条件', () => {
      it('should complete the only task in system', () => {
        const task = service.createTask(validCmd())
        const completed = service.completeTask(task.id)
        expect(completed.status).toBe(TaskStatus.COMPLETED)
      })

      it('should not affect other tasks when completing one among many', () => {
        const task1 = service.createTask(validCmd({ title: 'First' }))
        const task2 = service.createTask(validCmd({ title: 'Second' }))
        const task3 = service.createTask(validCmd({ title: 'Third' }))
        service.completeTask(task2.id)
        expect(task1.status).toBe(TaskStatus.TODO)
        expect(task2.status).toBe(TaskStatus.COMPLETED)
        expect(task3.status).toBe(TaskStatus.TODO)
      })

      it('should throw when completing an already completed task', () => {
        const task = service.createTask(validCmd())
        service.completeTask(task.id)
        expect(() => service.completeTask(task.id)).toThrow()
      })
    })

    describe('状态转换', () => {
      it('should allow TODO → COMPLETED transition', () => {
        const task = service.createTask(validCmd())
        expect(task.status).toBe(TaskStatus.TODO)
        service.completeTask(task.id)
        expect(task.status).toBe(TaskStatus.COMPLETED)
      })

      it('should reject COMPLETED → COMPLETED transition', () => {
        const task = service.createTask(validCmd())
        service.completeTask(task.id)
        expect(() => service.completeTask(task.id)).toThrow()
      })
    })

    describe('业务不变量', () => {
      it('should not change total task count after completing', () => {
        service.createTask(validCmd())
        service.createTask(validCmd())
        const tasks = service.listTasksByPriority('user-1')
        service.completeTask(tasks[0].id)
        expect(service.listTasksByPriority('user-1')).toHaveLength(2)
      })
    })
  })

  describe('listTasksByPriority', () => {
    describe('正常路径', () => {
      it('should return tasks sorted by priority descending: HIGH → MEDIUM → LOW', () => {
        service.createTask(validCmd({ priority: Priority.LOW }))
        service.createTask(validCmd({ priority: Priority.HIGH }))
        service.createTask(validCmd({ priority: Priority.MEDIUM }))
        const result = service.listTasksByPriority('user-1')
        expect(result.map((t) => t.priority)).toEqual([
          Priority.HIGH,
          Priority.MEDIUM,
          Priority.LOW,
        ])
      })

      it('should return single task as array of length 1', () => {
        service.createTask(validCmd())
        const result = service.listTasksByPriority('user-1')
        expect(result).toHaveLength(1)
      })

      it('should preserve insertion order among tasks with same priority', () => {
        service.createTask(validCmd({ priority: Priority.MEDIUM, title: 'A' }))
        service.createTask(validCmd({ priority: Priority.MEDIUM, title: 'B' }))
        service.createTask(validCmd({ priority: Priority.MEDIUM, title: 'C' }))
        const result = service.listTasksByPriority('user-1')
        expect(result.map((t) => t.title)).toEqual(['A', 'B', 'C'])
      })
    })

    describe('非法输入', () => {
      it('should throw when userId is empty string', () => {
        expect(() => service.listTasksByPriority('')).toThrow()
      })

      it('should throw when userId is null', () => {
        expect(() => service.listTasksByPriority(null as any)).toThrow()
      })

      it('should throw when userId is undefined', () => {
        expect(() => service.listTasksByPriority(undefined as any)).toThrow()
      })
    })

    describe('边界条件', () => {
      it('should return empty array when user has no tasks', () => {
        const result = service.listTasksByPriority('user-without-tasks')
        expect(result).toEqual([])
      })

      it('should handle large number of tasks', () => {
        for (let i = 0; i < 10000; i++) {
          service.createTask(validCmd({ title: `Task-${i}` }))
        }
        const result = service.listTasksByPriority('user-1')
        expect(result).toHaveLength(10000)
      })

      it('should return tasks in insertion order when all priorities are equal', () => {
        service.createTask(validCmd({ priority: Priority.LOW, title: 'First' }))
        service.createTask(validCmd({ priority: Priority.LOW, title: 'Second' }))
        service.createTask(validCmd({ priority: Priority.LOW, title: 'Third' }))
        const result = service.listTasksByPriority('user-1')
        expect(result.map((t) => t.title)).toEqual(['First', 'Second', 'Third'])
      })

      it('should exclude tasks belonging to other users', () => {
        service.createTask(validCmd({ userId: 'user-a' }))
        service.createTask(validCmd({ userId: 'user-b' }))
        service.createTask(validCmd({ userId: 'user-a' }))
        expect(service.listTasksByPriority('user-a')).toHaveLength(2)
        expect(service.listTasksByPriority('user-b')).toHaveLength(1)
      })

      it('should include both TODO and COMPLETED tasks', () => {
        const task1 = service.createTask(validCmd())
        const task2 = service.createTask(validCmd())
        service.completeTask(task1.id)
        const result = service.listTasksByPriority('user-1')
        expect(result).toHaveLength(2)
      })
    })

    describe('业务不变量', () => {
      it('should return array length equal to total tasks for that user', () => {
        service.createTask(validCmd())
        service.createTask(validCmd())
        service.createTask(validCmd())
        expect(service.listTasksByPriority('user-1')).toHaveLength(3)
      })

      it('should have every element with matching userId', () => {
        service.createTask(validCmd())
        service.createTask(validCmd())
        const result = service.listTasksByPriority('user-1')
        result.forEach((t) => expect(t.userId).toBe('user-1'))
      })

      it('should not allow external modification to affect internal storage', () => {
        const task = service.createTask(validCmd({ title: 'Original' }))
        const result = service.listTasksByPriority('user-1')
        result[0].title = 'Hacked'
        const again = service.listTasksByPriority('user-1')
        expect(again[0].title).toBe('Original')
      })
    })
  })

  describe('listDueTasks', () => {
    describe('正常路径', () => {
      it('should return tasks with dueDate before the given date', () => {
        service.createTask(validCmd({ dueDate: new Date('2025-01-01') }))
        service.createTask(validCmd({ dueDate: new Date('2025-06-01') }))
        const result = service.listDueTasks('user-1', new Date('2025-03-01'))
        expect(result).toHaveLength(1)
        expect(result[0].dueDate!.getTime()).toBe(new Date('2025-01-01').getTime())
      })

      it('should return tasks with dueDate equal to the given date', () => {
        service.createTask(validCmd({ dueDate: new Date('2025-06-15') }))
        const result = service.listDueTasks('user-1', new Date('2025-06-15'))
        expect(result).toHaveLength(1)
      })

      it('should return all tasks with dueDate <= date when multiple match', () => {
        service.createTask(validCmd({ dueDate: new Date('2025-01-01') }))
        service.createTask(validCmd({ dueDate: new Date('2025-03-15') }))
        service.createTask(validCmd({ dueDate: new Date('2025-06-30') }))
        const result = service.listDueTasks('user-1', new Date('2025-06-01'))
        expect(result).toHaveLength(2)
      })
    })

    describe('非法输入', () => {
      it('should throw when userId is empty string', () => {
        service.createTask(validCmd())
        expect(() => service.listDueTasks('', new Date())).toThrow()
      })

      it('should throw when userId is null', () => {
        expect(() => service.listDueTasks(null as any, new Date())).toThrow()
      })

      it('should throw when userId is undefined', () => {
        expect(() => service.listDueTasks(undefined as any, new Date())).toThrow()
      })

      it('should throw when date is Invalid Date', () => {
        service.createTask(validCmd())
        expect(() =>
          service.listDueTasks('user-1', new Date('not-a-valid-date')),
        ).toThrow()
      })

      it('should throw when date is null', () => {
        expect(() => service.listDueTasks('user-1', null as any)).toThrow()
      })

      it('should throw when date is undefined', () => {
        expect(() => service.listDueTasks('user-1', undefined as any)).toThrow()
      })
    })

    describe('边界条件', () => {
      it('should return empty array when user has no tasks', () => {
        const result = service.listDueTasks('empty-user', new Date())
        expect(result).toEqual([])
      })

      it('should return empty array when all dueDates are after the given date', () => {
        service.createTask(validCmd({ dueDate: new Date('2026-12-31') }))
        const result = service.listDueTasks('user-1', new Date('2025-01-01'))
        expect(result).toEqual([])
      })

      it('should return empty array when no tasks have a dueDate set', () => {
        service.createTask(validCmd({ dueDate: undefined }))
        service.createTask(validCmd({ dueDate: undefined }))
        const result = service.listDueTasks('user-1', new Date('2099-12-31'))
        expect(result).toEqual([])
      })

      it('should return matching tasks when date is Unix epoch', () => {
        service.createTask(validCmd({ dueDate: new Date(0) }))
        service.createTask(validCmd({ dueDate: new Date('2025-01-01') }))
        const result = service.listDueTasks('user-1', new Date(0))
        expect(result).toHaveLength(1)
      })

      it('should return all tasks with dueDate when date is far future', () => {
        service.createTask(validCmd({ dueDate: new Date('2025-01-01') }))
        service.createTask(validCmd({ dueDate: new Date('2026-06-15') }))
        const result = service.listDueTasks('user-1', new Date('2100-01-01'))
        expect(result).toHaveLength(2)
      })

      it('should handle dueDate equal to date at millisecond precision', () => {
        const exactDate = new Date('2025-06-15T12:00:00.000Z')
        service.createTask(validCmd({ dueDate: new Date(exactDate.getTime()) }))
        const result = service.listDueTasks('user-1', new Date(exactDate.getTime()))
        expect(result).toHaveLength(1)
      })

      it('should exclude other users tasks even when dueDate matches', () => {
        service.createTask(validCmd({ userId: 'user-a', dueDate: new Date('2025-01-01') }))
        service.createTask(validCmd({ userId: 'user-b', dueDate: new Date('2025-01-01') }))
        const resultA = service.listDueTasks('user-a', new Date('2025-06-01'))
        const resultB = service.listDueTasks('user-b', new Date('2025-06-01'))
        expect(resultA).toHaveLength(1)
        expect(resultB).toHaveLength(1)
        expect(resultA[0].userId).toBe('user-a')
        expect(resultB[0].userId).toBe('user-b')
      })
    })

    describe('业务不变量', () => {
      it('should only return tasks whose userId matches the query', () => {
        service.createTask(validCmd({ dueDate: new Date('2025-01-01') }))
        const result = service.listDueTasks('user-1', new Date('2025-06-01'))
        result.forEach((t) => expect(t.userId).toBe('user-1'))
      })

      it('should only return tasks with a defined dueDate', () => {
        service.createTask(validCmd({ dueDate: new Date('2025-01-01') }))
        service.createTask(validCmd({ dueDate: undefined }))
        const result = service.listDueTasks('user-1', new Date('2025-06-01'))
        expect(result).toHaveLength(1)
        result.forEach((t) => expect(t.dueDate).toBeDefined())
      })

      it('should guarantee every returned task has dueDate <= query date', () => {
        service.createTask(validCmd({ dueDate: new Date('2025-01-01') }))
        service.createTask(validCmd({ dueDate: new Date('2025-03-15') }))
        service.createTask(validCmd({ dueDate: new Date('2025-06-30') }))
        const queryDate = new Date('2025-06-01')
        const result = service.listDueTasks('user-1', queryDate)
        result.forEach((t) => {
          expect(t.dueDate!.getTime()).toBeLessThanOrEqual(queryDate.getTime())
        })
      })

      it('should not allow external modification to affect internal storage', () => {
        service.createTask(validCmd({ dueDate: new Date('2025-01-01') }))
        const result = service.listDueTasks('user-1', new Date('2025-06-01'))
        result[0].title = 'Hacked'
        const again = service.listDueTasks('user-1', new Date('2025-06-01'))
        expect(again[0].title).toBe('Test Task')
      })

      it('should include completed tasks when their dueDate matches', () => {
        const task = service.createTask(validCmd({ dueDate: new Date('2025-01-01') }))
        service.completeTask(task.id)
        const result = service.listDueTasks('user-1', new Date('2025-06-01'))
        expect(result.find((t) => t.id === task.id)).toBeDefined()
        expect(result.find((t) => t.id === task.id)!.status).toBe(TaskStatus.COMPLETED)
      })
    })
  })
})
