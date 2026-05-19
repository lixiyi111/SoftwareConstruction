import type { TaskListRepository } from '../../domain/index.js';
import { TaskListId } from '../../domain/index.js';
import type { ProgressReportDTO } from '../dto/ProgressReportDTO.js';

/**
 * Application service for progress reporting.
 */
export class ProgressApplicationService {
  constructor(private readonly taskListRepo: TaskListRepository) {}

  getProgressReport(): ProgressReportDTO {
    const taskList = this.taskListRepo.findById(
      new TaskListId('00000000-0000-0000-0000-000000000001'),
    );
    if (!taskList) {
      return { total: 0, todo: 0, inProgress: 0, done: 0, cancelled: 0, completionRate: 0 };
    }
    const report = taskList.computeProgressReport();
    return {
      total: report.total,
      todo: report.todo,
      inProgress: report.inProgress,
      done: report.done,
      cancelled: report.cancelled,
      completionRate: report.completionRate,
    };
  }
}
