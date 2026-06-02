/**
 * TaskListId — UUID format validation tests.
 * Follows the same pattern as TaskId.test.ts.
 */
import { describe, it, expect } from 'vitest';
import { TaskListId, DomainError } from '../../../../src/domain/index.js';

describe('TaskListId', () => {
  const VALID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

  it('should accept a valid UUID', () => {
    const id = new TaskListId(VALID);
    expect(id.value).toBe(VALID);
  });

  it('should reject an empty string', () => {
    expect(() => new TaskListId('')).toThrow(DomainError);
  });

  it('should reject a non-UUID string', () => {
    expect(() => new TaskListId('not-a-uuid')).toThrow(DomainError);
  });

  it('should reject UUID with missing segments', () => {
    expect(() => new TaskListId('a0eebc99-9c0b-4ef8')).toThrow(DomainError);
  });

  it('should reject UUID with extra characters', () => {
    expect(() => new TaskListId(`${VALID}x`)).toThrow(DomainError);
  });

  it('should accept uppercase UUID', () => {
    const upper = VALID.toUpperCase();
    const id = new TaskListId(upper);
    expect(id.value).toBe(upper);
  });

  it('equals() should return true for same value', () => {
    const a = new TaskListId(VALID);
    const b = new TaskListId(VALID);
    expect(a.equals(b)).toBe(true);
  });

  it('equals() should return false for different values', () => {
    const a = new TaskListId(VALID);
    const b = new TaskListId('b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11');
    expect(a.equals(b)).toBe(false);
  });
});
