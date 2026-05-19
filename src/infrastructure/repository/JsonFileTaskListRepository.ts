import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import type { TaskListRepository, TaskListId } from '../../domain/index.js';
import { TaskListId as TListId, UserId, TaskId, TaskName, Description } from '../../domain/index.js';
import { Priority, TaskStatus, ReminderPolicy, Task, TaskList } from '../../domain/index.js';

interface TaskRecord {
  id: string;
  name: string;
  description: string;
  priority: string;
  status: string;
  deadline: string | null;
  reminderType: string;
  reminderLeadTime: number | null;
  createdAt: string;
  updatedAt: string;
}

interface TaskListRecord {
  taskListId: string;
  userId: string;
  tasks: TaskRecord[];
}

/**
 * JSON file-backed repository.
 * Serializes the entire TaskList aggregate to a single JSON file.
 */
export class JsonFileTaskListRepository implements TaskListRepository {
  constructor(private readonly filePath: string) {}

  findById(id: TaskListId): TaskList | null {
    if (!existsSync(this.filePath)) return null;
    const raw = readFileSync(this.filePath, 'utf-8');
    const data: TaskListRecord = JSON.parse(raw);
    if (data.taskListId !== id.value) return null;

    return this.deserialize(data);
  }

  save(taskList: TaskList): void {
    const data = this.serialize(taskList);
    writeFileSync(this.filePath, JSON.stringify(data, null, 2), 'utf-8');
  }

  delete(_id: TaskListId): void {
    // For a single-file store, delete is effectively clearing the file.
    writeFileSync(this.filePath, '', 'utf-8');
  }

  // ── Serialization ──────────────────────────────────────────

  private serialize(taskList: TaskList): TaskListRecord {
    return {
      taskListId: taskList.taskListId.value,
      userId: taskList.userId.value,
      tasks: taskList.tasks.map((t) => ({
        id: t.taskId.value,
        name: t.name.value,
        description: t.description.value,
        priority: t.priority.value,
        status: t.status.value,
        deadline: t.deadline?.toISOString() ?? null,
        reminderType: t.reminderPolicy.type,
        reminderLeadTime: t.reminderPolicy.leadTimeMinutes,
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString(),
      })),
    };
  }

  private deserialize(record: TaskListRecord): TaskList {
    const taskList = new TaskList(
      new TListId(record.taskListId),
      new UserId(record.userId),
    );

    for (const t of record.tasks) {
      const task = new Task(
        new TaskId(t.id),
        new TaskName(t.name),
        new Description(t.description),
        Priority.fromString(t.priority),
        TaskStatus.fromString(t.status),
        t.deadline ? new Date(t.deadline) : null,
        t.reminderType === 'none'
          ? ReminderPolicy.none()
          : t.reminderType === 'at_deadline'
            ? ReminderPolicy.atDeadline()
            : ReminderPolicy.before(t.reminderLeadTime!),
        new Date(t.createdAt),
        new Date(t.updatedAt),
      );
      taskList.addTask(task);
    }

    return taskList;
  }
}
