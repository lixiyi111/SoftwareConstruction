import { DomainError } from '../error/DomainError.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class UserId {
  constructor(private readonly _value: string) {
    if (!UUID_REGEX.test(_value)) {
      throw new DomainError(`Invalid UserId format: "${_value}"`);
    }
  }

  get value(): string {
    return this._value;
  }

  equals(other: UserId): boolean {
    return this._value === other._value;
  }
}
