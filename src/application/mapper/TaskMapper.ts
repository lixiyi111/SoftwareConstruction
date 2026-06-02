import type { Task } from '../../domain/entity/Task.js';
import type { TaskDTO, DueReminderDTO } from '../dto/TaskDTO.js';
import type { DueReminder } from '../../domain/aggregate/TaskList.js';

/**
 * TaskMapper 职责（精简后）：
 * 只负责 Task 实体与 TaskDTO 之间的双向映射，
 * 以及 DueReminder → DueReminderDTO 的映射。
 *
 * 值对象创建 → 见 DomainFactory
 * 过滤条件映射 → 见 FilterMapper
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

  static dueReminderToDTO(reminder: DueReminder): DueReminderDTO {
    return {
      taskId: reminder.taskId,
      taskName: reminder.taskName,
      reminderType: reminder.reminderType,
    };
  }
}
