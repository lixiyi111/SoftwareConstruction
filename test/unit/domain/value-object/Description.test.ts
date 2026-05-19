/**
 * Description — validation boundary tests.
 */
import { describe, it, expect } from 'vitest';
import { Description, DomainError } from '../../../../src/domain/index.js';

describe('Description', () => {
  it('should accept empty string', () => {
    const d = new Description('');
    expect(d.value).toBe('');
  });

  it('should accept string up to 500 characters', () => {
    const d = new Description('a'.repeat(500));
    expect(d.value.length).toBe(500);
  });

  it('should reject string over 500 characters', () => {
    expect(() => new Description('a'.repeat(501))).toThrow(DomainError);
  });

  it('should preserve whitespace (no trimming rule for description)', () => {
    const d = new Description('  spaced  ');
    expect(d.value).toBe('  spaced  ');
  });

  it('should preserve original string value', () => {
    const text = 'Read chapters 1-3 about DDD tactical patterns';
    const d = new Description(text);
    expect(d.value).toBe(text);
  });
});
