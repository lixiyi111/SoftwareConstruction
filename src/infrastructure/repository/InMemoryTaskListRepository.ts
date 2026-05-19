import type { TaskListRepository, TaskList, TaskListId } from '../../domain/index.js';

/**
 * In-memory implementation of TaskListRepository.
 * Useful for testing and as a fallback when no file storage is configured.
 */
export class InMemoryTaskListRepository implements TaskListRepository {
  private readonly store = new Map<string, TaskList>();

  findById(id: TaskListId): TaskList | null {
    return this.store.get(id.value) ?? null;
  }

  save(taskList: TaskList): void {
    this.store.set(taskList.taskListId.value, taskList);
  }

  delete(id: TaskListId): void {
    this.store.delete(id.value);
  }

  clear(): void {
    this.store.clear();
  }
}
