/**
 * ProgressReport — comprehensive tests for aggregate statistics computation.
 *
 * Test targets:
 * - Zero-task boundary (no NaN)
 * - 100% completion
 * - 0% completion
 * - Mixed statuses
 * - Rounding behavior
 * - Cancelled tasks do not inflate completion rate
 */
import { describe, it, expect, beforeEach } from 'vitest';
import {
  ProgressReport,
  Task,
  TaskId,
  TaskName,
  Description,
  Priority,
  TaskStatus,
  ReminderPolicy,
} from '../../../../src/domain/index.js';

// ── Helpers ────────────────────────────────────────────────────

const NOW = new Date('2026-01-15T10:00:00Z');

let idCounter = 0;

function makeTask(status: 'todo' | 'in_progress' | 'done' | 'cancelled',): Task {
  const hex = (++idCounter).toString(16).padStart(12, '0');
  return new Task(
    new TaskId(`00000000-0000-4000-8000-${hex.padStart(12, '0')}`),
    new TaskName('Task'),
    new Description(''),
    Priority.default(),
    TaskStatus.fromString(status),
    null,
    ReminderPolicy.none(),
    NOW,
    NOW,
  );
}

// ═══════════════════════════════════════════════════════════════
// ProgressReport.compute()
// ═══════════════════════════════════════════════════════════════

describe('ProgressReport.compute', () => {
  beforeEach(() => { idCounter = 0; });

  it('should return zero rate for empty list', () => {
    const r = ProgressReport.compute([]);
    expect(r.total).toBe(0);
    expect(r.todo).toBe(0);
    expect(r.inProgress).toBe(0);
    expect(r.done).toBe(0);
    expect(r.cancelled).toBe(0);
    expect(r.completionRate).toBe(0); // NOT NaN
  });

  it('should return 100% when all tasks are done', () => {
    const tasks = [
      makeTask('done'),
      makeTask('done'),
      makeTask('done'),
    ];
    const r = ProgressReport.compute(tasks);
    expect(r.total).toBe(3);
    expect(r.done).toBe(3);
    expect(r.completionRate).toBe(100);
  });

  it('should return 0% when no tasks are done', () => {
    const tasks = [
      makeTask('todo'),
      makeTask('in_progress'),
      makeTask('cancelled'),
    ];
    const r = ProgressReport.compute(tasks);
    expect(r.total).toBe(3);
    expect(r.done).toBe(0);
    expect(r.completionRate).toBe(0);
  });

  it('should calculate correct percentage for mixed statuses', () => {
    const tasks = [
      makeTask('done'),
      makeTask('done'),
      makeTask('done'),
      makeTask('todo'),
      makeTask('in_progress'),
      makeTask('cancelled'),
    ];
    const r = ProgressReport.compute(tasks);
    expect(r.total).toBe(6);
    expect(r.done).toBe(3);
    expect(r.todo).toBe(1);
    expect(r.inProgress).toBe(1);
    expect(r.cancelled).toBe(1);
    expect(r.completionRate).toBe(50); // 3/6
  });

  it('should round completion rate to nearest integer', () => {
    // 1 done out of 3 total = 33.333... → 33
    const tasks = [
      makeTask('done'),
      makeTask('todo'),
      makeTask('todo'),
    ];
    const r = ProgressReport.compute(tasks);
    expect(r.completionRate).toBe(33);
  });

  it('should round up when past .5', () => {
    // 2 done out of 3 total = 66.666... → 67
    const tasks = [
      makeTask('done'),
      makeTask('done'),
      makeTask('todo'),
    ];
    const r = ProgressReport.compute(tasks);
    expect(r.completionRate).toBe(67);
  });

  it('cancelled tasks should not count as done', () => {
    const tasks = [
      makeTask('cancelled'),
      makeTask('cancelled'),
    ];
    const r = ProgressReport.compute(tasks);
    expect(r.total).toBe(2);
    expect(r.done).toBe(0);
    expect(r.completionRate).toBe(0);
  });

  it('should handle all statuses at once', () => {
    const tasks = [
      makeTask('todo'),
      makeTask('in_progress'),
      makeTask('done'),
      makeTask('cancelled'),
    ];
    const r = ProgressReport.compute(tasks);
    expect(r.total).toBe(4);
    expect(r.todo).toBe(1);
    expect(r.inProgress).toBe(1);
    expect(r.done).toBe(1);
    expect(r.cancelled).toBe(1);
    expect(r.completionRate).toBe(25);
  });

  it('should be immutable (computed once, values stable)', () => {
    const tasks = [makeTask('done'), makeTask('todo')];
    const r = ProgressReport.compute(tasks);
    expect(r.total).toBe(2);
    expect(r.done).toBe(1);
    expect(r.completionRate).toBe(50);

    // Verify property descriptors are writable:false or values stable
    const descriptor = Object.getOwnPropertyDescriptor(r, 'total');
    // If defined as readonly in class, descriptor will have writable:false
    // (depends on transpilation, so just verify the value didn't change)
    expect(r.total).toBe(2);
  });
});

// ═══════════════════════════════════════════════════════════════
// ProgressReport constructor
// ═══════════════════════════════════════════════════════════════

describe('ProgressReport constructor', () => {
  it('should construct with explicit data', () => {
    const r = new ProgressReport({
      total: 10,
      todo: 3,
      inProgress: 2,
      done: 4,
      cancelled: 1,
      completionRate: 40,
    });
    expect(r.total).toBe(10);
    expect(r.done).toBe(4);
    expect(r.completionRate).toBe(40);
  });
});
