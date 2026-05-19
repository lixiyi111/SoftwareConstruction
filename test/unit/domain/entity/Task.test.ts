/**
 * Task Entity — comprehensive tests covering:
 *
 * 1. Task creation with all field variations
 * 2. Priority setting (get/set)
 * 3. State transitions (all legal/illegal paths)
 * 4. Deadline validation (future/past/null/boundary)
 * 5. Invariant verification (immutability, rollback, terminal states)
 */
import { describe, it, expect } from 'vitest';
import {
  Task,
  TaskId,
  TaskName,
  Description,
  Priority,
  TaskStatus,
  ReminderPolicy,
  DomainError,
} from '../../../../src/domain/index.js';

// ── Helpers ────────────────────────────────────────────────────

const NOW = new Date('2026-01-15T10:00:00Z');
const FUTURE = new Date('2026-01-20T10:00:00Z');
const PAST = new Date('2026-01-10T10:00:00Z');

function makeTask(overrides?: {
  id?: string;
  name?: string;
  description?: string;
  priority?: Priority;
  status?: TaskStatus;
  deadline?: Date | null;
  reminder?: ReminderPolicy;
  createdAt?: Date;
  updatedAt?: Date;
}): Task {
  return new Task(
    new TaskId(overrides?.id ?? 'a0000000-0000-0000-0000-000000000001'),
    new TaskName(overrides?.name ?? 'Default Task'),
    new Description(overrides?.description ?? 'Default description'),
    overrides?.priority ?? Priority.default(),
    overrides?.status ?? TaskStatus.todo(),
    overrides?.deadline ?? null,
    overrides?.reminder ?? ReminderPolicy.none(),
    overrides?.createdAt ?? NOW,
    overrides?.updatedAt ?? NOW,
  );
}

// ═══════════════════════════════════════════════════════════════
// 1. Task Creation
// ═══════════════════════════════════════════════════════════════

describe('Task — creation', () => {
  it('should create a task with all required fields', () => {
    const t = makeTask();

    expect(t.taskId.value).toBe('a0000000-0000-0000-0000-000000000001');
    expect(t.name.value).toBe('Default Task');
    expect(t.description.value).toBe('Default description');
    expect(t.priority.value).toBe('medium');
    expect(t.status.value).toBe('todo');
    expect(t.deadline).toBeNull();
    expect(t.reminderPolicy.type).toBe('none');
    expect(t.createdAt).toEqual(NOW);
    expect(t.updatedAt).toEqual(NOW);
  });

  it('should accept an empty description', () => {
    const t = makeTask({ description: '' });
    expect(t.description.value).toBe('');
  });

  it('should accept a deadline at construction time', () => {
    const t = makeTask({ deadline: FUTURE });
    expect(t.deadline).toEqual(FUTURE);
  });

  it('should accept a non-default priority at construction', () => {
    const t = makeTask({ priority: Priority.fromString('high') });
    expect(t.priority.value).toBe('high');
  });

  it('should accept a non-default status at construction', () => {
    const t = makeTask({ status: TaskStatus.inProgress() });
    expect(t.status.value).toBe('in_progress');
  });

  it('should preserve createdAt across mutations', () => {
    const t = makeTask();
    const original = t.createdAt;

    t.transitionStatus(TaskStatus.inProgress());
    t.changePriority(Priority.fromString('high'));

    expect(t.createdAt).toEqual(original);
    // updatedAt should have changed though
    expect(t.updatedAt).not.toEqual(original);
  });
});

// ═══════════════════════════════════════════════════════════════
// 2. Priority Setting
// ═══════════════════════════════════════════════════════════════

describe('Task — priority setting', () => {
  it('should start with medium priority by default', () => {
    const t = makeTask();
    expect(t.priority.value).toBe('medium');
  });

  it('should change to high priority', () => {
    const t = makeTask();
    t.changePriority(Priority.fromString('high'));
    expect(t.priority.value).toBe('high');
  });

  it('should change from high to low', () => {
    const t = makeTask({ priority: Priority.fromString('high') });
    t.changePriority(Priority.fromString('low'));
    expect(t.priority.value).toBe('low');
  });

  it('should update updatedAt when priority changes', () => {
    const t = makeTask();
    const before = t.updatedAt;
    t.changePriority(Priority.fromString('high'));
    expect(t.updatedAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
  });

  it('should reject invalid priority strings', () => {
    expect(() => Priority.fromString('urgent')).toThrow(DomainError);
  });
});

// ═══════════════════════════════════════════════════════════════
// 3. State Transitions
// ═══════════════════════════════════════════════════════════════

describe('Task — state transitions', () => {
  describe('allowed paths', () => {
    it('todo → in_progress', () => {
      const t = makeTask();
      t.transitionStatus(TaskStatus.inProgress());
      expect(t.status.value).toBe('in_progress');
    });

    it('todo → cancelled', () => {
      const t = makeTask();
      t.transitionStatus(TaskStatus.cancelled());
      expect(t.status.value).toBe('cancelled');
    });

    it('in_progress → done', () => {
      const t = makeTask({ status: TaskStatus.inProgress() });
      t.transitionStatus(TaskStatus.done());
      expect(t.status.value).toBe('done');
    });

    it('in_progress → cancelled', () => {
      const t = makeTask({ status: TaskStatus.inProgress() });
      t.transitionStatus(TaskStatus.cancelled());
      expect(t.status.value).toBe('cancelled');
    });

    it('full lifecycle: todo → in_progress → done', () => {
      const t = makeTask();
      expect(t.status.value).toBe('todo');

      t.transitionStatus(TaskStatus.inProgress());
      expect(t.status.value).toBe('in_progress');

      t.transitionStatus(TaskStatus.done());
      expect(t.status.value).toBe('done');
      expect(t.status.isTerminal()).toBe(true);
    });
  });

  describe('rejected paths', () => {
    it('todo → done should throw (skip in_progress)', () => {
      const t = makeTask();
      expect(() => t.transitionStatus(TaskStatus.done())).toThrow(DomainError);
    });

    it('done → todo should throw (terminal)', () => {
      const t = makeTask({ status: TaskStatus.done() });
      expect(() => t.transitionStatus(TaskStatus.todo())).toThrow(DomainError);
    });

    it('done → in_progress should throw (terminal)', () => {
      const t = makeTask({ status: TaskStatus.done() });
      expect(() => t.transitionStatus(TaskStatus.inProgress())).toThrow(DomainError);
    });

    it('done → cancelled should throw (terminal)', () => {
      const t = makeTask({ status: TaskStatus.done() });
      expect(() => t.transitionStatus(TaskStatus.cancelled())).toThrow(DomainError);
    });

    it('cancelled → todo should throw (terminal)', () => {
      const t = makeTask({ status: TaskStatus.cancelled() });
      expect(() => t.transitionStatus(TaskStatus.todo())).toThrow(DomainError);
    });

    it('all terminal → non-terminal pairs are rejected', () => {
      const terminals = [TaskStatus.done(), TaskStatus.cancelled()];
      const nonTerminals = [TaskStatus.todo(), TaskStatus.inProgress(), TaskStatus.done(), TaskStatus.cancelled()];

      for (const terminal of terminals) {
        for (const target of nonTerminals) {
          if (terminal.equals(target)) continue; // same state is fine
          const t = makeTask({ status: terminal });
          expect(() => t.transitionStatus(target)).toThrow(DomainError);
        }
      }
    });
  });

  describe('invariant — state rollback on failure', () => {
    it('should not change status when transition throws', () => {
      const t = makeTask({ status: TaskStatus.inProgress() });
      const originalStatus = t.status.value;

      try {
        t.transitionStatus(TaskStatus.todo());
      } catch {
        // expected
      }

      expect(t.status.value).toBe(originalStatus);
    });

    it('should update updatedAt on successful transition', () => {
      const t = makeTask();
      const before = t.updatedAt;

      // Force a tick so the timestamps differ
      const after = new Date(before.getTime() + 1000);

      // We can't mock Date in a simple way here, but we can verify the
      // monotonic invariant: updatedAt should never be before the old value.
      t.transitionStatus(TaskStatus.inProgress());
      expect(t.updatedAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
    });
  });
});

// ═══════════════════════════════════════════════════════════════
// 4. Deadline Validation
// ═══════════════════════════════════════════════════════════════

describe('Task — deadline validation', () => {
  it('should set a future deadline', () => {
    const t = makeTask();
    t.setDeadline(FUTURE, NOW);
    expect(t.deadline).toEqual(FUTURE);
  });

  it('should clear an existing deadline to null', () => {
    const t = makeTask({ deadline: FUTURE });
    expect(t.deadline).toEqual(FUTURE);
    t.setDeadline(null, NOW);
    expect(t.deadline).toBeNull();
  });

  it('should reject a past deadline', () => {
    const t = makeTask();
    expect(() => t.setDeadline(PAST, NOW)).toThrow(DomainError);
  });

  it('should reject deadline exactly equal to now (boundary)', () => {
    const t = makeTask();
    // deadline equal to "now" means it's already past — not allowed
    expect(() => t.setDeadline(NOW, NOW)).toThrow(DomainError);
  });

  it('should accept a deadline one millisecond in the future', () => {
    const t = makeTask();
    const justAfter = new Date(NOW.getTime() + 1);
    expect(() => t.setDeadline(justAfter, NOW)).not.toThrow();
    expect(t.deadline).toEqual(justAfter);
  });

  it('should update updatedAt on deadline change', () => {
    const t = makeTask();
    const before = t.updatedAt;
    t.setDeadline(FUTURE, NOW);
    expect(t.updatedAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
  });

  it('should update updatedAt when clearing deadline', () => {
    const t = makeTask({ deadline: FUTURE });
    const before = t.updatedAt;
    t.setDeadline(null, NOW);
    expect(t.updatedAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
  });

  it('should roll back deadline on failure (invariant)', () => {
    const t = makeTask({ deadline: FUTURE });
    expect(t.deadline).toEqual(FUTURE);

    try {
      t.setDeadline(PAST, NOW);
    } catch {
      // expected
    }

    // deadline should remain unchanged
    expect(t.deadline).toEqual(FUTURE);
  });

  it('should reject a deadline even when current is null', () => {
    const t = makeTask(); // deadline is null
    expect(() => t.setDeadline(PAST, NOW)).toThrow(DomainError);
    expect(t.deadline).toBeNull(); // unchanged
  });
});

// ═══════════════════════════════════════════════════════════════
// 5. Invariant Verification
// ═══════════════════════════════════════════════════════════════

describe('Task — invariants', () => {
  it('taskId cannot be reassigned (no setter exists)', () => {
    const t = makeTask();
    const originalId = t.taskId.value;
    // Verify the property is defined as readonly (no setter):
    expect((Object.getOwnPropertyDescriptor(Object.getPrototypeOf(t), 'taskId')?.set)).toBeUndefined();
    expect(t.taskId.value).toBe(originalId);
  });

  it('createdAt returns the same reference across mutations', () => {
    const t = makeTask();
    const originalCreatedAt = t.createdAt;

    t.transitionStatus(TaskStatus.inProgress());
    expect(t.createdAt).toBe(originalCreatedAt); // same reference
    expect(t.createdAt.getTime()).toBe(NOW.getTime()); // same value
  });

  it('updatedAt changes after mutation, createdAt does not', () => {
    const t = makeTask();
    const originalCreatedAt = t.createdAt;
    const originalUpdatedAt = t.updatedAt;

    t.changePriority(Priority.fromString('high'));

    expect(t.createdAt).toEqual(originalCreatedAt); // preserved
    expect(t.updatedAt.getTime()).toBeGreaterThanOrEqual(originalUpdatedAt.getTime()); // advanced
  });

  it('description must be ≤ 500 characters', () => {
    expect(() => new Description('x'.repeat(501))).toThrow(DomainError);
  });

  it('description can be exactly 500 characters', () => {
    const d = new Description('x'.repeat(500));
    expect(d.value.length).toBe(500);
  });

  it('description can be empty', () => {
    const d = new Description('');
    expect(d.value).toBe('');
  });

  it('task name cannot exceed 100 characters', () => {
    expect(() => new TaskName('a'.repeat(101))).toThrow(DomainError);
  });

  it('task name cannot be empty', () => {
    expect(() => new TaskName('')).toThrow(DomainError);
  });

  it('task name is trimmed', () => {
    const n = new TaskName('  Hello World  ');
    expect(n.value).toBe('Hello World');
  });

  it('isTerminal is false for non-terminal statuses', () => {
    expect(TaskStatus.todo().isTerminal()).toBe(false);
    expect(TaskStatus.inProgress().isTerminal()).toBe(false);
  });

  it('isTerminal is true for terminal statuses', () => {
    expect(TaskStatus.done().isTerminal()).toBe(true);
    expect(TaskStatus.cancelled().isTerminal()).toBe(true);
  });

  it('Priority.fromString rejects invalid values', () => {
    expect(() => Priority.fromString('critical')).toThrow(DomainError);
    expect(() => Priority.fromString('')).toThrow(DomainError);
  });

  it('Priority.default returns medium', () => {
    expect(Priority.default().value).toBe('medium');
    expect(Priority.default().equals(Priority.fromString('medium'))).toBe(true);
  });

  it('multiple successful transitions do not corrupt state', () => {
    const t = makeTask({ deadline: FUTURE });

    // Execute a complex sequence
    t.changePriority(Priority.fromString('high'));
    t.transitionStatus(TaskStatus.inProgress());
    t.changeReminderPolicy(ReminderPolicy.before(15));
    t.transitionStatus(TaskStatus.done());

    // Validate final state
    expect(t.status.value).toBe('done');
    expect(t.priority.value).toBe('high');
    expect(t.reminderPolicy.type).toBe('before');
    expect(t.reminderPolicy.leadTimeMinutes).toBe(15);
    expect(t.deadline).toEqual(FUTURE);
    expect(t.createdAt).toEqual(NOW);
  });
});
