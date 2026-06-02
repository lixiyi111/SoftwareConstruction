/**
 * UserId — UUID format validation tests.
 * Follows the same pattern as TaskId.test.ts.
 */
import { describe, it, expect } from 'vitest';
import { UserId, DomainError } from '../../../../src/domain/index.js';

describe('UserId', () => {
  const VALID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';

  it('should accept a valid UUID', () => {
    const id = new UserId(VALID);
    expect(id.value).toBe(VALID);
  });

  it('should reject an empty string', () => {
    expect(() => new UserId('')).toThrow(DomainError);
  });

  it('should reject a non-UUID string', () => {
    expect(() => new UserId('not-a-uuid')).toThrow(DomainError);
  });

  it('should reject UUID with missing segments', () => {
    expect(() => new UserId('a0eebc99-9c0b-4ef8')).toThrow(DomainError);
  });

  it('should reject UUID with extra characters', () => {
    expect(() => new UserId(`${VALID}x`)).toThrow(DomainError);
  });

  it('should accept uppercase UUID', () => {
    const upper = VALID.toUpperCase();
    const id = new UserId(upper);
    expect(id.value).toBe(upper);
  });

  it('equals() should return true for same value', () => {
    const a = new UserId(VALID);
    const b = new UserId(VALID);
    expect(a.equals(b)).toBe(true);
  });

  it('equals() should return false for different values', () => {
    const a = new UserId(VALID);
    const b = new UserId('b0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11');
    expect(a.equals(b)).toBe(false);
  });
});
