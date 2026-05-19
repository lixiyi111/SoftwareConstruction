import { describe, it, expect } from 'vitest';
import { ReminderPolicy, DomainError } from '../../../../src/domain/index.js';

describe('ReminderPolicy', () => {
  describe('creation', () => {
    it('should create none policy', () => {
      const p = ReminderPolicy.none();
      expect(p.type).toBe('none');
      expect(p.leadTimeMinutes).toBeNull();
    });

    it('should create at_deadline policy', () => {
      const p = ReminderPolicy.atDeadline();
      expect(p.type).toBe('at_deadline');
      expect(p.leadTimeMinutes).toBeNull();
    });

    it('should create before policy with positive integer', () => {
      const p = ReminderPolicy.before(30);
      expect(p.type).toBe('before');
      expect(p.leadTimeMinutes).toBe(30);
    });

    it('should reject non-positive lead time', () => {
      expect(() => ReminderPolicy.before(0)).toThrow(DomainError);
      expect(() => ReminderPolicy.before(-5)).toThrow(DomainError);
    });

    it('should reject non-integer lead time', () => {
      expect(() => ReminderPolicy.before(30.5)).toThrow(DomainError);
    });
  });

  describe('isDue', () => {
    const deadline = new Date('2026-01-15T10:00:00Z');

    it('none is never due', () => {
      expect(ReminderPolicy.none().isDue(deadline, new Date('2026-01-15T10:30:00Z'))).toBe(false);
    });

    it('at_deadline is due when now >= deadline', () => {
      expect(ReminderPolicy.atDeadline().isDue(deadline, deadline)).toBe(true);
      expect(ReminderPolicy.atDeadline().isDue(deadline, new Date('2026-01-15T09:59:00Z'))).toBe(false);
    });

    it('before is due when past the trigger point', () => {
      const policy = ReminderPolicy.before(30);
      const triggerTime = new Date('2026-01-15T09:30:00Z');
      expect(policy.isDue(deadline, triggerTime)).toBe(true);
      expect(policy.isDue(deadline, new Date('2026-01-15T09:29:59Z'))).toBe(false);
    });

    it('returns false when deadline is null', () => {
      expect(ReminderPolicy.atDeadline().isDue(null, new Date())).toBe(false);
      expect(ReminderPolicy.before(30).isDue(null, new Date())).toBe(false);
    });
  });
});
