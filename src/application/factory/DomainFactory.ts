import { TaskName, Description, TaskId, TaskStatus, Priority } from '../../domain/index.js';

/**
 * 领域值对象工厂。
 *
 * 职责：将原始类型（string, number 等）转换为领域值对象。
 * 这是唯一负责值对象创建逻辑的入口，便于统一验证规则。
 *
 * 独立于 TaskMapper 的原因：
 * - 值对象创建是「构造逻辑」，而非「映射逻辑」
 * - 值对象验证规则的变更不影响 DTO 映射
 * - 可被多个应用服务复用
 */
export class DomainFactory {
  static toTaskId(id: string): TaskId {
    return new TaskId(id);
  }

  static toTaskName(name: string): TaskName {
    return new TaskName(name);
  }

  static toDescription(description?: string): Description {
    return new Description(description ?? '');
  }

  static toTaskStatus(status: string): TaskStatus {
    return TaskStatus.fromString(status);
  }

  static toPriority(priority: string): Priority {
    return Priority.fromString(priority);
  }
}
