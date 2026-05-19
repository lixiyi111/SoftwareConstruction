import { DomainError } from '../error/DomainError.js';

export type StatusType = 'todo' | 'in_progress' | 'done' | 'cancelled';

type TransitionMap = Record<string, StatusType[]>;

const TRANSITIONS: TransitionMap = {
  todo: ['in_progress', 'cancelled'],
  in_progress: ['done', 'cancelled'],
  done: [],
  cancelled: [],
};

export class TaskStatus {
  private constructor(private readonly _value: StatusType) {}

  static todo(): TaskStatus {
    return new TaskStatus('todo');
  }

  static inProgress(): TaskStatus {
    return new TaskStatus('in_progress');
  }

  static done(): TaskStatus {
    return new TaskStatus('done');
  }

  static cancelled(): TaskStatus {
    return new TaskStatus('cancelled');
  }

  static fromString(s: string): TaskStatus {
    switch (s) {
      case 'todo':
        return TaskStatus.todo();
      case 'in_progress':
        return TaskStatus.inProgress();
      case 'done':
        return TaskStatus.done();
      case 'cancelled':
        return TaskStatus.cancelled();
      default:
        throw new DomainError(`Invalid status: "${s}"`);
    }
  }

  transitionTo(target: TaskStatus): TaskStatus {
    const allowed = TRANSITIONS[this._value];
    if (!allowed.includes(target._value)) {
      throw new DomainError(
        `Cannot transition from '${this._value}' to '${target._value}'`,
      );
    }
    return new TaskStatus(target._value);
  }

  get value(): string {
    return this._value;
  }

  isTerminal(): boolean {
    return TRANSITIONS[this._value].length === 0;
  }

  equals(other: TaskStatus): boolean {
    return this._value === other._value;
  }
}
