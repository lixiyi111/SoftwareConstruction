import { describe, it, expect } from 'vitest';
import { Priority, DomainError } from '../../../../src/domain/index.js';

describe('Priority', () => {
  it('should create from valid strings', () => {
    expect(Priority.fromString('high').value).toBe('high');
    expect(Priority.fromString('medium').value).toBe('medium');
    expect(Priority.fromString('low').value).toBe('low');
  });

  it('should reject invalid strings', () => {
    expect(() => Priority.fromString('urgent')).toThrow(DomainError);
  });

  it('should default to medium', () => {
    expect(Priority.default().value).toBe('medium');
  });

  it('should compare rankings', () => {
    expect(Priority.fromString('high').higherThan(Priority.fromString('low'))).toBe(true);
    expect(Priority.fromString('low').higherThan(Priority.fromString('high'))).toBe(false);
    expect(Priority.fromString('medium').higherThan(Priority.fromString('medium'))).toBe(false);
  });
});
