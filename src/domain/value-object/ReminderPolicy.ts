import { DomainError } from '../error/DomainError.js';

export type ReminderType = 'none' | 'at_deadline' | 'before';

export class ReminderPolicy {
  private constructor(
    private readonly _type: ReminderType,
    private readonly _leadTimeMinutes: number | null,
  ) {}

  static none(): ReminderPolicy {
    return new ReminderPolicy('none', null);
  }

  static atDeadline(): ReminderPolicy {
    return new ReminderPolicy('at_deadline', null);
  }

  static before(leadTimeMinutes: number): ReminderPolicy {
    if (!Number.isInteger(leadTimeMinutes) || leadTimeMinutes <= 0) {
      throw new DomainError('leadTimeMinutes must be a positive integer');
    }
    return new ReminderPolicy('before', leadTimeMinutes);
  }

  get type(): ReminderType {
    return this._type;
  }

  get leadTimeMinutes(): number | null {
    return this._leadTimeMinutes;
  }

  isDue(taskDeadline: Date | null, now: Date): boolean {
    if (this._type === 'none' || taskDeadline === null) {
      return false;
    }
    if (this._type === 'at_deadline') {
      return now >= taskDeadline;
    }
    const triggerTime = new Date(
      taskDeadline.getTime() - this._leadTimeMinutes! * 60 * 1000,
    );
    return now >= triggerTime;
  }

  equals(other: ReminderPolicy): boolean {
    return this._type === other._type && this._leadTimeMinutes === other._leadTimeMinutes;
  }
}
