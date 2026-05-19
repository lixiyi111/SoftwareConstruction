import { describe, it, expect } from 'vitest';
import { TaskName, DomainError } from '../../../../src/domain/index.js';

describe('TaskName', () => {
  it('should accept valid names', () => {
    const name = new TaskName('Read DDD book');
    expect(name.value).toBe('Read DDD book');
  });

  it('should trim whitespace', () => {
    const name = new TaskName('  Study  ');
    expect(name.value).toBe('Study');
  });

  it('should reject empty string', () => {
    expect(() => new TaskName('')).toThrow(DomainError);
    expect(() => new TaskName('   ')).toThrow(DomainError);
  });

  it('should reject names longer than 100 characters', () => {
    expect(() => new TaskName('a'.repeat(101))).toThrow(DomainError);
  });

  it('should accept exactly 100 characters', () => {
    const name = new TaskName('a'.repeat(100));
    expect(name.value.length).toBe(100);
  });
});
