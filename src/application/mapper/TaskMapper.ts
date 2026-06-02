import type { Task } from '../../domain/entity/Task.js';
import type { TaskDTO, DueReminderDTO } from '../dto/TaskDTO.js';
import type { DueReminder } from '../../domain/aggregate/TaskList.js';
import {
  ValueObjectStrategy,
  DateSerializationStrategy,
  ReminderPolicyStrategy,
} from './FieldSerializationStrategy.js';

/**
 * TaskMapper 职责（精简后）：
 * 只负责 Task 实体与 TaskDTO 之间的双向映射，
 * 以及 DueReminder → DueReminderDTO 的映射。
 *
 * 序列化细节 → 见 FieldSerializationStrategy（策略模式）
 * 值对象创建  → 见 DomainFactory
 * 过滤条件映射 → 见 FilterMapper
 */
export class TaskMapper {
  static toDTO(task: Task): TaskDTO {
    return {
      ...ValueObjectStrategy.serialize(task),
      ...DateSerializationStrategy.serialize(task),
      ...ReminderPolicyStrategy.serialize(task),
    } as TaskDTO;
  }

  static dueReminderToDTO(reminder: DueReminder): DueReminderDTO {
    return {
      taskId: reminder.taskId,
      taskName: reminder.taskName,
      reminderType: reminder.reminderType,
    };
  }
}
