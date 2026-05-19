import type { TaskList } from '../aggregate/TaskList.js';
import type { TaskListId } from '../value-object/TaskListId.js';

/**
 * Repository interface for TaskList aggregate.
 * Defined in the domain layer — implemented in infrastructure.
 */
export interface TaskListRepository {
  findById(id: TaskListId): TaskList | null;
  save(taskList: TaskList): void;
  delete(id: TaskListId): void;
}
