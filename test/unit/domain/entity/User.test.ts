/**
 * User Entity — basic construction and invariant tests.
 *
 * The User entity is currently a simple data holder.
 * As user-related behavior grows (rename, deactivation, etc.),
 * tests for state transitions and business rules should be added here.
 */
import { describe, it, expect } from 'vitest';
import { User, UserId } from '../../../../src/domain/index.js';

describe('User', () => {
  const VALID_ID = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
  const NOW = new Date('2026-01-15T10:00:00Z');

  it('should create a user with all required fields', () => {
    const user = new User(new UserId(VALID_ID), 'Alice', NOW);

    expect(user.userId.value).toBe(VALID_ID);
    expect(user.name).toBe('Alice');
    expect(user.createdAt).toEqual(NOW);
  });

  it('should allow name with special characters', () => {
    const user = new User(new UserId(VALID_ID), '张伟', NOW);
    expect(user.name).toBe('张伟');
  });

  it('should preserve createdAt across calls', () => {
    const user = new User(new UserId(VALID_ID), 'Bob', NOW);
    expect(user.createdAt.getTime()).toBe(NOW.getTime());
  });

  it('should expose userId as readonly (no setter)', () => {
    const user = new User(new UserId(VALID_ID), 'Charlie', NOW);
    // Verify no setter exists on the property
    const descriptor = Object.getOwnPropertyDescriptor(
      Object.getPrototypeOf(user),
      'userId',
    );
    expect(descriptor?.set).toBeUndefined();
    expect(user.userId.value).toBe(VALID_ID);
  });

  it('should accept empty string as name', () => {
    const user = new User(new UserId(VALID_ID), '', NOW);
    expect(user.name).toBe('');
  });
});
