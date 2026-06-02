import type { Task } from '../../domain/entity/Task.js';
import type { TaskDTO } from '../dto/TaskDTO.js';

/**
 * Task → TaskDTO 字段序列化策略接口 (Strategy Pattern)
 *
 * 将不同数据类型的序列化算法封装为独立策略：
 * - ValueObjectStrategy: 处理值对象的 .value 取值
 * - DateSerializationStrategy: 处理 Date 到 ISO 字符串的转换
 * - ReminderPolicyStrategy: 处理提醒策略对象的扁平化
 *
 * 使用策略模式的好处：
 * 1. 每种序列化算法独立封装、独立可测
 * 2. 新增字段类型只需新增策略，无需修改 TaskMapper
 * 3. 策略间互不影响，符合单一职责
 */
export interface FieldSerializationStrategy {
  /** 从 Task 实体提取部分 DTO 字段 */
  serialize(task: Task): Partial<TaskDTO>;
}

// ── 具体策略 ─────────────────────────────────────────────

/**
 * 值对象取值策略。
 *
 * 处理通过值对象 .value 属性直接取值的字段：
 * id, name, description, priority, status
 */
export class ValueObjectStrategy {
  static serialize(task: Task): Partial<TaskDTO> {
    return {
      id: task.taskId.value,
      name: task.name.value,
      description: task.description.value,
      priority: task.priority.value,
      status: task.status.value,
    };
  }
}

/**
 * 日期序列化策略。
 *
 * 处理 Date 类型字段的 ISO 字符串格式化：
 * - deadline: Date | null → ISO string | null
 * - createdAt: Date → ISO string
 * - updatedAt: Date → ISO string
 */
export class DateSerializationStrategy {
  static serialize(task: Task): Partial<TaskDTO> {
    return {
      deadline: task.deadline?.toISOString() ?? null,
      createdAt: task.createdAt.toISOString(),
      updatedAt: task.updatedAt.toISOString(),
    };
  }
}

/**
 * 提醒策略扁平化策略。
 *
 * 将 ReminderPolicy 值对象展开为两个标量 DTO 字段：
 * - reminderType: string
 * - reminderLeadTime: number | null
 */
export class ReminderPolicyStrategy {
  static serialize(task: Task): Partial<TaskDTO> {
    return {
      reminderType: task.reminderPolicy.type,
      reminderLeadTime: task.reminderPolicy.leadTimeMinutes,
    };
  }
}
