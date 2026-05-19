import { DomainError } from '../error/DomainError.js';
import type { TaskListId } from '../value-object/TaskListId.js';
import type { UserId } from '../value-object/UserId.js';
import type { TaskId } from '../value-object/TaskId.js';
import type { Priority } from '../value-object/Priority.js';
import { TaskStatus } from '../value-object/TaskStatus.js';
import { ProgressReport } from '../value-object/ProgressReport.js';
import { Task } from '../entity/Task.js';

export interface TaskFilter {
  status?: TaskStatus;
  priority?: Priority;
}

export type TaskSortField = 'createdAt' | 'deadline' | 'priority';
export type SortDirection = 'asc' | 'desc';

export interface TaskSort {
  field: TaskSortField;
  direction: SortDirection;
}

export interface DueReminder {
  taskId: string;
  taskName: string;
  reminderType: string;
}

/**
 * Aggregate root for a user's collection of tasks.
 * All task operations go through this aggregate to maintain consistency.
 */
export class TaskList {
  private readonly _tasks: Map<string, Task> = new Map();

  constructor(
    private readonly _taskListId: TaskListId,
    private readonly _userId: UserId,
  ) {}

  get taskListId(): TaskListId {
    return this._taskListId;
  }

  get userId(): UserId {
    return this._userId;
  }

  get tasks(): readonly Task[] {
    return Array.from(this._tasks.values());
  }

  // ── Write operations ─────────────────────────────────────

  addTask(task: Task): void {
    const id = task.taskId.value;
    if (this._tasks.has(id)) {
      throw new DomainError(`Task ${id} already exists in this list`);
    }
    this._tasks.set(id, task);
  }

  removeTask(taskId: TaskId): void {
    if (!this._tasks.has(taskId.value)) {
      throw new DomainError(`Task ${taskId.value} not found`);
    }
    this._tasks.delete(taskId.value);
  }

  getTask(taskId: TaskId): Task {
    const task = this._tasks.get(taskId.value);
    if (!task) {
      throw new DomainError(`Task ${taskId.value} not found`);
    }
    return task;
  }

  // ── Query operations ─────────────────────────────────────

  findTasks(filter?: TaskFilter, sort?: TaskSort): Task[] {
    let result = Array.from(this._tasks.values());

    if (filter?.status) {
      result = result.filter((t) => t.status.equals(filter.status!));
    }
    if (filter?.priority) {
      result = result.filter((t) => t.priority.equals(filter.priority!));
    }

    if (sort) {
      result.sort((a, b) => {
        let cmp = 0;
        switch (sort.field) {
          case 'createdAt':
            cmp = a.createdAt.getTime() - b.createdAt.getTime();
            break;
          case 'deadline': {
            const da = a.deadline?.getTime() ?? Infinity;
            const db = b.deadline?.getTime() ?? Infinity;
            cmp = da - db;
            break;
          }
          case 'priority':
            cmp = a.priority.rank - b.priority.rank;
            break;
        }
        return sort.direction === 'desc' ? -cmp : cmp;
      });
    }

    return result;
  }

  computeProgressReport(): ProgressReport {
    return ProgressReport.compute(Array.from(this._tasks.values()));
  }

  checkReminders(now: Date): DueReminder[] {
    const result: DueReminder[] = [];
    for (const task of this._tasks.values()) {
      if (task.status.isTerminal()) continue;
      if (task.reminderPolicy.isDue(task.deadline, now)) {
        result.push({
          taskId: task.taskId.value,
          taskName: task.name.value,
          reminderType: task.reminderPolicy.type,
        });
      }
    }
    return result;
  }
}
