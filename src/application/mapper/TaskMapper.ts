import type { Task } from '../../domain/entity/Task.js';
import type { TaskDTO } from '../dto/TaskDTO.js';
import type { DueReminder, TaskFilter, TaskSort } from '../../domain/aggregate/TaskList.js';
import type { TaskFilterDTO } from '../dto/TaskFilterDTO.js';
import { TaskStatus, Priority, TaskId, TaskName, Description } from '../../domain/index.js';
import type { DueReminderDTO } from '../dto/TaskDTO.js';

/**
 * Maps between domain objects and application DTOs.
 * This is the only place where Task ↔ TaskDTO conversion lives.
 */
export class TaskMapper {
  static toDTO(task: Task): TaskDTO {
    return {
      id: task.taskId.value,
      name: task.name.value,
      description: task.description.value,
      priority: task.priority.value,
      status: task.status.value,
      deadline: task.deadline?.toISOString() ?? null,
      reminderType: task.reminderPolicy.type,
      reminderLeadTime: task.reminderPolicy.leadTimeMinutes,
      createdAt: task.createdAt.toISOString(),
      updatedAt: task.updatedAt.toISOString(),
    };
  }

  static toFilter(filter: TaskFilterDTO): { filter?: TaskFilter; sort?: TaskSort } {
    const domainFilter: TaskFilter = {};
    if (filter.status) {
      domainFilter.status = TaskStatus.fromString(filter.status);
    }
    if (filter.priority) {
      domainFilter.priority = Priority.fromString(filter.priority);
    }

    let sort: TaskSort | undefined;
    if (filter.sortField) {
      sort = {
        field: filter.sortField as TaskSort['field'],
        direction: (filter.sortDirection as TaskSort['direction']) ?? 'desc',
      };
    }

    return {
      filter: Object.keys(domainFilter).length > 0 ? domainFilter : undefined,
      sort,
    };
  }

  static dueReminderToDTO(reminder: DueReminder): DueReminderDTO {
    return {
      taskId: reminder.taskId,
      taskName: reminder.taskName,
      reminderType: reminder.reminderType,
    };
  }

  /**
   * Convert raw DTO fields to domain value objects.
   * Used by the application service when creating a task.
   */
  static toDomainValues(dto: {
    name: string;
    description?: string;
  }): { name: TaskName; description: Description } {
    return {
      name: new TaskName(dto.name),
      description: new Description(dto.description ?? ''),
    };
  }

  static toTaskId(id: string): TaskId {
    return new TaskId(id);
  }

  static toTaskStatus(status: string): TaskStatus {
    return TaskStatus.fromString(status);
  }

  static toPriority(priority: string): Priority {
    return Priority.fromString(priority);
  }
}
