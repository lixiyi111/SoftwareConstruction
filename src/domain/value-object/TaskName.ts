import { DomainError } from '../error/DomainError.js';

export class TaskName {
  constructor(private readonly _value: string) {
    const trimmed = _value.trim();
    if (trimmed.length < 1 || trimmed.length > 100) {
      throw new DomainError('Task name must be 1-100 characters');
    }
    this._value = trimmed;
  }

  get value(): string {
    return this._value;
  }
}
