/**
 * DomainFactory — value object creation tests.
 *
 * Covers:
 * 1. toTaskName() — name creation with validation
 * 2. toDescription() — description creation, empty default
 * 3. toTaskId() — UUID validation
 * 4. toTaskStatus() — status string conversion
 * 5. toPriority() — priority string conversion
 */
import { describe, it, expect } from 'vitest';
import { DomainFactory } from '../../../../src/application/index.js';
import {
  TaskId,
  TaskName,
  Description,
  TaskStatus,
  Priority,
} from '../../../../src/domain/index.js';

describe('DomainFactory.toTaskName', () => {
  it('should create a TaskName from non-empty string', () => {
    const name = DomainFactory.toTaskName('My Task');
    expect(name).toBeInstanceOf(TaskName);
    expect(name.value).toBe('My Task');
  });

  it('should throw for empty name', () => {
    expect(() => DomainFactory.toTaskName('')).toThrow();
  });

  it('should throw for name exceeding 100 characters', () => {
    expect(() => DomainFactory.toTaskName('x'.repeat(101))).toThrow();
  });
});

describe('DomainFactory.toDescription', () => {
  it('should create a Description from non-empty string', () => {
    const desc = DomainFactory.toDescription('Some description');
    expect(desc).toBeInstanceOf(Description);
    expect(desc.value).toBe('Some description');
  });

  it('should default to empty string when not provided', () => {
    const desc = DomainFactory.toDescription();
    expect(desc.value).toBe('');
  });

  it('should throw for description exceeding 500 characters', () => {
    expect(() => DomainFactory.toDescription('x'.repeat(501))).toThrow();
  });
});

describe('DomainFactory.toTaskId', () => {
  it('should convert valid UUID string to TaskId', () => {
    const id = DomainFactory.toTaskId('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11');
    expect(id).toBeInstanceOf(TaskId);
    expect(id.value).toBe('a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11');
  });

  it('should throw for invalid UUID', () => {
    expect(() => DomainFactory.toTaskId('bad-id')).toThrow();
  });
});

describe('DomainFactory.toTaskStatus', () => {
  it('should convert valid status string', () => {
    const status = DomainFactory.toTaskStatus('in_progress');
    expect(status).toBeInstanceOf(TaskStatus);
    expect(status.value).toBe('in_progress');
  });

  it('should throw for invalid status', () => {
    expect(() => DomainFactory.toTaskStatus('unknown')).toThrow();
  });
});

describe('DomainFactory.toPriority', () => {
  it('should convert valid priority string', () => {
    const priority = DomainFactory.toPriority('high');
    expect(priority).toBeInstanceOf(Priority);
    expect(priority.value).toBe('high');
  });

  it('should throw for invalid priority', () => {
    expect(() => DomainFactory.toPriority('critical')).toThrow();
  });
});
