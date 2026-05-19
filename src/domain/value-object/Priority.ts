import { DomainError } from '../error/DomainError.js';

export type PriorityLevel = 'high' | 'medium' | 'low';

const VALID_VALUES: PriorityLevel[] = ['high', 'medium', 'low'];

const RANK: Record<PriorityLevel, number> = {
  low: 0,
  medium: 1,
  high: 2,
};

export class Priority {
  private constructor(private readonly _level: PriorityLevel) {}

  static fromString(s: string): Priority {
    if (!(VALID_VALUES as string[]).includes(s)) {
      throw new DomainError(`Invalid priority: "${s}". Must be high, medium, or low`);
    }
    return new Priority(s as PriorityLevel);
  }

  static default(): Priority {
    return new Priority('medium');
  }

  get value(): string {
    return this._level;
  }

  get rank(): number {
    return RANK[this._level];
  }

  higherThan(other: Priority): boolean {
    return this.rank > other.rank;
  }

  equals(other: Priority): boolean {
    return this._level === other._level;
  }
}
