import { DomainError } from '../error/DomainError.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class TaskId {
  constructor(private readonly _value: string) {
    if (!UUID_REGEX.test(_value)) {
      throw new DomainError(`Invalid TaskId format: "${_value}"`);
    }
  }

  get value(): string {
    return this._value;
  }

  equals(other: TaskId): boolean {
    return this._value === other._value;
  }
}
