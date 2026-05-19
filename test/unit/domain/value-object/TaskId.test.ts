/**
 * TaskId — UUID format validation tests.
 */
import { describe, it, expect } from 'vitest';
import { TaskId, DomainError } from '../../../../src/domain/index.js';

describe('TaskId', () => {
  const VALID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

  it('should accept a valid UUID', () => {
    const id = new TaskId(VALID);
    expect(id.value).toBe(VALID);
  });

  it('should reject an empty string', () => {
    expect(() => new TaskId('')).toThrow(DomainError);
  });

  it('should reject a non-UUID string', () => {
    expect(() => new TaskId('not-a-uuid')).toThrow(DomainError);
  });

  it('should reject UUID with missing segments', () => {
    expect(() => new TaskId('a0eebc99-9c0b-4ef8')).toThrow(DomainError);
  });

  it('should reject UUID with extra characters', () => {
    expect(() => new TaskId(`${VALID}x`)).toThrow(DomainError);
  });

  it('should accept uppercase UUID', () => {
    const upper = VALID.toUpperCase();
    const id = new TaskId(upper);
    expect(id.value).toBe(upper);
  });

  it('equals() should return true for same value', () => {
    const a = new TaskId(VALID);
    const b = new TaskId(VALID);
    expect(a.equals(b)).toBe(true);
  });

  it('equals() should return false for different values', () => {
    const a = new TaskId(VALID);
    const b = new TaskId('b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11');
    expect(a.equals(b)).toBe(false);
  });
});
