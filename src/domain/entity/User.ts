import type { UserId } from '../value-object/UserId.js';

export class User {
  constructor(
    private readonly _userId: UserId,
    private readonly _name: string,
    private readonly _createdAt: Date,
  ) {}

  get userId(): UserId {
    return this._userId;
  }

  get name(): string {
    return this._name;
  }

  get createdAt(): Date {
    return this._createdAt;
  }
}
