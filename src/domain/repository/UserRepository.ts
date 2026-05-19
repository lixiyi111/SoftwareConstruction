import type { User } from '../entity/User.js';
import type { UserId } from '../value-object/UserId.js';

export interface UserRepository {
  findById(id: UserId): User | null;
  save(user: User): void;
}
