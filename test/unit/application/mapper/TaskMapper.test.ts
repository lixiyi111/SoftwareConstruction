/**
 * TaskMapper — mapping logic tests.
 *
 * Covers:
 * 1. toDTO() — Task entity → TaskDTO
 * 2. dueReminderToDTO() — DueReminder → DueReminderDTO
 *
 * 值对象创建 → DomainFactory.test.ts
 * 过滤条件映射 → FilterMapper.test.ts
 */
import { describe, it, expect } from 'vitest';
import { TaskMapper } from '../../../../src/application/index.js';
import {
  Task,
  TaskId,
  TaskName,
  Description,
  Priority,
  TaskStatus,
  ReminderPolicy,
} from '../../../../src/domain/index.js';
import type { DueReminder } from '../../../../src/domain/aggregate/TaskList.js';

// ── Helpers ────────────────────────────────────────────────────

const NOW = new Date('2026-01-15T10:00:00Z');

function makeTask(overrides?: {
  deadline?: Date | null;
  reminderPolicy?: ReminderPolicy;
}): Task {
  return new Task(
    new TaskId('a0000000-0000-0000-0000-000000000001'),
    new TaskName('Test Task'),
    new Description('A test description'),
    Priority.fromString('high'),
    TaskStatus.inProgress(),
    overrides?.deadline ?? null,
    overrides?.reminderPolicy ?? ReminderPolicy.none(),
    NOW,
    NOW,
  );
}

// ═══════════════════════════════════════════════════════════════
// 1. toDTO
// ═══════════════════════════════════════════════════════════════

describe('TaskMapper.toDTO', () => {
  it('should map all basic fields correctly', () => {
    const task = makeTask();
    const dto = TaskMapper.toDTO(task);

    expect(dto.id).toBe('a0000000-0000-0000-0000-000000000001');
    expect(dto.name).toBe('Test Task');
    expect(dto.description).toBe('A test description');
    expect(dto.priority).toBe('high');
    expect(dto.status).toBe('in_progress');
  });

  it('should map deadline to ISO string when present', () => {
    const deadline = new Date('2026-01-20T10:00:00Z');
    const task = makeTask({ deadline });
    const dto = TaskMapper.toDTO(task);

    expect(dto.deadline).toBe(deadline.toISOString());
  });

  it('should map deadline to null when not set', () => {
    const task = makeTask({ deadline: null });
    const dto = TaskMapper.toDTO(task);

    expect(dto.deadline).toBeNull();
  });

  it('should map reminderPolicy none correctly', () => {
    const task = makeTask({ reminderPolicy: ReminderPolicy.none() });
    const dto = TaskMapper.toDTO(task);

    expect(dto.reminderType).toBe('none');
    expect(dto.reminderLeadTime).toBeNull();
  });

  it('should map reminderPolicy at_deadline correctly', () => {
    const task = makeTask({ reminderPolicy: ReminderPolicy.atDeadline() });
    const dto = TaskMapper.toDTO(task);

    expect(dto.reminderType).toBe('at_deadline');
    expect(dto.reminderLeadTime).toBeNull();
  });

  it('should map reminderPolicy before correctly', () => {
    const task = makeTask({ reminderPolicy: ReminderPolicy.before(30) });
    const dto = TaskMapper.toDTO(task);

    expect(dto.reminderType).toBe('before');
    expect(dto.reminderLeadTime).toBe(30);
  });

  it('should map timestamps to ISO strings', () => {
    const task = makeTask();
    const dto = TaskMapper.toDTO(task);

    expect(dto.createdAt).toBe(NOW.toISOString());
    expect(dto.updatedAt).toBe(NOW.toISOString());
  });

  it('should produce a complete DTO (all fields defined)', () => {
    const task = makeTask({ deadline: new Date('2026-01-20T10:00:00Z') });
    const dto = TaskMapper.toDTO(task);

    const keys: (keyof typeof dto)[] = [
      'id', 'name', 'description', 'priority', 'status',
      'deadline', 'reminderType', 'reminderLeadTime',
      'createdAt', 'updatedAt',
    ];
    for (const key of keys) {
      expect(dto[key]).not.toBeUndefined();
    }
  });
});

// ═══════════════════════════════════════════════════════════════
// 2. dueReminderToDTO
// ═══════════════════════════════════════════════════════════════

describe('TaskMapper.dueReminderToDTO', () => {
  it('should map DueReminder to DueReminderDTO', () => {
    const reminder: DueReminder = {
      taskId: 'a0000000-0000-0000-0000-000000000001',
      taskName: 'Overdue task',
      reminderType: 'at_deadline',
    };

    const dto = TaskMapper.dueReminderToDTO(reminder);

    expect(dto.taskId).toBe('a0000000-0000-0000-0000-000000000001');
    expect(dto.taskName).toBe('Overdue task');
    expect(dto.reminderType).toBe('at_deadline');
  });

  it('should map before type reminder', () => {
    const reminder: DueReminder = {
      taskId: 'b0000000-0000-0000-0000-000000000002',
      taskName: 'Upcoming task',
      reminderType: 'before',
    };

    const dto = TaskMapper.dueReminderToDTO(reminder);
    expect(dto.reminderType).toBe('before');
  });
});
