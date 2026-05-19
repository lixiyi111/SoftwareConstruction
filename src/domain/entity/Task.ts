import { DomainError } from '../error/DomainError.js';
import type { TaskId } from '../value-object/TaskId.js';
import type { TaskName } from '../value-object/TaskName.js';
import type { Description } from '../value-object/Description.js';
import type { Priority } from '../value-object/Priority.js';
import { TaskStatus } from '../value-object/TaskStatus.js';
import type { ReminderPolicy } from '../value-object/ReminderPolicy.js';

/**
 * Core domain entity representing a learning task.
 * Encapsulates all task-related business rules within its own boundary.
 */
export class Task {
  constructor(
    private readonly _taskId: TaskId,
    private _name: TaskName,
    private _description: Description,
    private _priority: Priority,
    private _status: TaskStatus,
    private _deadline: Date | null,
    private _reminderPolicy: ReminderPolicy,
    private readonly _createdAt: Date,
    private _updatedAt: Date,
  ) {}

  // ── Getters ──────────────────────────────────────────────

  get taskId(): TaskId {
    return this._taskId;
  }
  get name(): TaskName {
    return this._name;
  }
  get description(): Description {
    return this._description;
  }
  get priority(): Priority {
    return this._priority;
  }
  get status(): TaskStatus {
    return this._status;
  }
  get deadline(): Date | null {
    return this._deadline;
  }
  get reminderPolicy(): ReminderPolicy {
    return this._reminderPolicy;
  }
  get createdAt(): Date {
    return this._createdAt;
  }
  get updatedAt(): Date {
    return this._updatedAt;
  }

  // ── Domain methods ───────────────────────────────────────

  transitionStatus(target: TaskStatus): void {
    this._status = this._status.transitionTo(target);
    this._updatedAt = new Date();
  }

  setDeadline(deadline: Date | null, now: Date): void {
    if (deadline !== null && deadline <= now) {
      throw new DomainError('Deadline must be in the future');
    }
    this._deadline = deadline;
    this._updatedAt = new Date();
  }

  changeName(name: TaskName): void {
    this._name = name;
    this._updatedAt = new Date();
  }

  changeDescription(description: Description): void {
    this._description = description;
    this._updatedAt = new Date();
  }

  changePriority(priority: Priority): void {
    this._priority = priority;
    this._updatedAt = new Date();
  }

  changeReminderPolicy(policy: ReminderPolicy): void {
    this._reminderPolicy = policy;
    this._updatedAt = new Date();
  }
}
