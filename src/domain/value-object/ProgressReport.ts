import type { Task } from '../entity/Task.js';

export interface ProgressReportData {
  total: number;
  todo: number;
  inProgress: number;
  done: number;
  cancelled: number;
  completionRate: number; // 0-100
}

export class ProgressReport {
  readonly total: number;
  readonly todo: number;
  readonly inProgress: number;
  readonly done: number;
  readonly cancelled: number;
  readonly completionRate: number;

  constructor(data: ProgressReportData) {
    this.total = data.total;
    this.todo = data.todo;
    this.inProgress = data.inProgress;
    this.done = data.done;
    this.cancelled = data.cancelled;
    this.completionRate = data.completionRate;
  }

  static compute(tasks: Task[]): ProgressReport {
    const total = tasks.length;
    const todo = tasks.filter((t) => t.status.value === 'todo').length;
    const inProgress = tasks.filter((t) => t.status.value === 'in_progress').length;
    const done = tasks.filter((t) => t.status.value === 'done').length;
    const cancelled = tasks.filter((t) => t.status.value === 'cancelled').length;
    const completionRate = total > 0 ? Math.round((done / total) * 100) : 0;

    return new ProgressReport({ total, todo, inProgress, done, cancelled, completionRate });
  }
}
