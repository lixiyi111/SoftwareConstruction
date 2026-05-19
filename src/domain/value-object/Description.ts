import { DomainError } from '../error/DomainError.js';

export class Description {
  constructor(private readonly _value: string) {
    if (_value.length > 500) {
      throw new DomainError('Description must be at most 500 characters');
    }
  }

  get value(): string {
    return this._value;
  }
}
