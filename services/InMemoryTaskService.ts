import { Task } from "../models/Task";
import { TaskStatus } from "../models/TaskStatus";
import { Priority } from "../models/Priority";
import { CreateTaskCommand, TaskService } from "../interfaces/TaskService";

export class InMemoryTaskService implements TaskService {
  private tasks: Map<string, Task> = new Map();
  private nextId = 1;

  createTask(input: CreateTaskCommand): Task {
    if (!input.title || input.title.trim() === "") throw new Error("Title is required");
    if (!input.userId || input.userId.trim() === "") throw new Error("UserId is required");
    if (!Object.values(Priority).includes(input.priority)) throw new Error("Invalid priority");

    const task: Task = {
      id: String(this.nextId++),
      title: input.title,
      userId: input.userId,
      priority: input.priority,
      status: TaskStatus.TODO,
      createdAt: new Date(),
      dueDate: input.dueDate,
    };
    this.tasks.set(task.id, task);
    return task;
  }

  completeTask(taskId: string): Task {
    if (!taskId) throw new Error("TaskId is required");
    const task = this.tasks.get(taskId);
    if (!task) throw new Error(`Task ${taskId} not found`);
    if (task.status === TaskStatus.COMPLETED) throw new Error("Task already completed");
    task.status = TaskStatus.COMPLETED;
    return task;
  }

  listTasksByPriority(userId: string): Task[] {
    if (!userId) throw new Error("UserId is required");

    const priorityOrder: Record<string, number> = {
      [Priority.HIGH]: 0,
      [Priority.MEDIUM]: 1,
      [Priority.LOW]: 2,
    };

    return Array.from(this.tasks.values())
      .filter((t) => t.userId === userId)
      .sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority])
      .map((t) => this.cloneTask(t));
  }

  listDueTasks(userId: string, date: Date): Task[] {
    if (!userId) throw new Error("UserId is required");
    if (!date || isNaN(date.getTime())) throw new Error("Invalid date");

    return Array.from(this.tasks.values())
      .filter((t) => t.userId === userId && t.dueDate && t.dueDate <= date)
      .map((t) => this.cloneTask(t));
  }

  private cloneTask(t: Task): Task {
    return {
      ...t,
      createdAt: new Date(t.createdAt.getTime()),
      dueDate: t.dueDate ? new Date(t.dueDate.getTime()) : undefined,
    };
  }
}
