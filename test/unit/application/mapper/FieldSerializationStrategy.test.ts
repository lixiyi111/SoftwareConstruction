/**
 * FieldSerializationStrategy — 策略模式独立测试。
 *
 * 覆盖三个具体策略：
 * 1. ValueObjectStrategy — 值对象 .value 取值
 * 2. DateSerializationStrategy — Date → ISO 字符串
 * 3. ReminderPolicyStrategy — ReminderPolicy 扁平化
 *
 * 以及复合测试验证三个 partial 合并后完整覆盖 TaskDTO。
 */
import { describe, it, expect } from 'vitest';
import {
  ValueObjectStrategy,
  DateSerializationStrategy,
  ReminderPolicyStrategy,
} from '../../../../src/application/mapper/FieldSerializationStrategy.js';
import {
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
// 1. ValueObjectStrategy
// ═══════════════════════════════════════════════════════════════

describe('ValueObjectStrategy.serialize', () => {
  it('should extract value-object .value for id', () => {
    const result = ValueObjectStrategy.serialize(makeTask());
    expect(result.id).toBe('a0000000-0000-0000-0000-000000000001');
  });

  it('should extract value-object .value for name', () => {
    const result = ValueObjectStrategy.serialize(makeTask());
    expect(result.name).toBe('Test Task');
  });

  it('should extract value-object .value for description', () => {
    const result = ValueObjectStrategy.serialize(makeTask());
    expect(result.description).toBe('A test description');
  });

  it('should extract value-object .value for priority', () => {
    const result = ValueObjectStrategy.serialize(makeTask());
    expect(result.priority).toBe('high');
  });

  it('should extract value-object .value for status', () => {
    const result = ValueObjectStrategy.serialize(makeTask());
    expect(result.status).toBe('in_progress');
  });

  it('should return only the 5 value-object keys', () => {
    const result = ValueObjectStrategy.serialize(makeTask());
    expect(Object.keys(result).sort()).toEqual([
      'description', 'id', 'name', 'priority', 'status',
    ]);
  });
});

// ═══════════════════════════════════════════════════════════════
// 2. DateSerializationStrategy
// ═══════════════════════════════════════════════════════════════

describe('DateSerializationStrategy.serialize', () => {
  it('should serialize createdAt to ISO string', () => {
    const result = DateSerializationStrategy.serialize(makeTask());
    expect(result.createdAt).toBe(NOW.toISOString());
  });

  it('should serialize updatedAt to ISO string', () => {
    const result = DateSerializationStrategy.serialize(makeTask());
    expect(result.updatedAt).toBe(NOW.toISOString());
  });

  it('should serialize deadline to ISO string when present', () => {
    const deadline = new Date('2026-01-20T10:00:00Z');
    const result = DateSerializationStrategy.serialize(makeTask({ deadline }));
    expect(result.deadline).toBe(deadline.toISOString());
  });

  it('should serialize deadline to null when not set', () => {
    const result = DateSerializationStrategy.serialize(makeTask({ deadline: null }));
    expect(result.deadline).toBeNull();
  });

  it('should return only the 3 date keys', () => {
    const result = DateSerializationStrategy.serialize(makeTask());
    expect(Object.keys(result).sort()).toEqual([
      'createdAt', 'deadline', 'updatedAt',
    ]);
  });
});

// ═══════════════════════════════════════════════════════════════
// 3. ReminderPolicyStrategy
// ═══════════════════════════════════════════════════════════════

describe('ReminderPolicyStrategy.serialize', () => {
  it('should map ReminderPolicy.none() correctly', () => {
    const task = makeTask({ reminderPolicy: ReminderPolicy.none() });
    const result = ReminderPolicyStrategy.serialize(task);
    expect(result.reminderType).toBe('none');
    expect(result.reminderLeadTime).toBeNull();
  });

  it('should map ReminderPolicy.atDeadline() correctly', () => {
    const task = makeTask({ reminderPolicy: ReminderPolicy.atDeadline() });
    const result = ReminderPolicyStrategy.serialize(task);
    expect(result.reminderType).toBe('at_deadline');
    expect(result.reminderLeadTime).toBeNull();
  });

  it('should map ReminderPolicy.before() with lead time correctly', () => {
    const task = makeTask({ reminderPolicy: ReminderPolicy.before(30) });
    const result = ReminderPolicyStrategy.serialize(task);
    expect(result.reminderType).toBe('before');
    expect(result.reminderLeadTime).toBe(30);
  });

  it('should return only the 2 reminder keys', () => {
    const task = makeTask({ reminderPolicy: ReminderPolicy.atDeadline() });
    const result = ReminderPolicyStrategy.serialize(task);
    expect(Object.keys(result).sort()).toEqual([
      'reminderLeadTime', 'reminderType',
    ]);
  });
});

// ═══════════════════════════════════════════════════════════════
// 4. Composite — 覆盖完整性验证
// ═══════════════════════════════════════════════════════════════

describe('Composite: all strategies produce a complete TaskDTO', () => {
  it('should cover all 10 TaskDTO fields with no overlap', () => {
    const task = makeTask({ deadline: new Date('2026-01-20T10:00:00Z') });

    const partial1 = ValueObjectStrategy.serialize(task);
    const partial2 = DateSerializationStrategy.serialize(task);
    const partial3 = ReminderPolicyStrategy.serialize(task);

    const allKeys = [
      ...Object.keys(partial1),
      ...Object.keys(partial2),
      ...Object.keys(partial3),
    ];

    const expectedKeys = [
      'id', 'name', 'description', 'priority', 'status',
      'deadline', 'createdAt', 'updatedAt',
      'reminderType', 'reminderLeadTime',
    ];

    expect(allKeys.sort()).toEqual(expectedKeys.sort());
  });

  it('should produce correct values when merging all partials', () => {
    const deadline = new Date('2026-01-20T10:00:00Z');
    const task = makeTask({ deadline, reminderPolicy: ReminderPolicy.before(15) });

    const dto = {
      ...ValueObjectStrategy.serialize(task),
      ...DateSerializationStrategy.serialize(task),
      ...ReminderPolicyStrategy.serialize(task),
    } as const;

    expect(dto.id).toBe('a0000000-0000-0000-0000-000000000001');
    expect(dto.name).toBe('Test Task');
    expect(dto.description).toBe('A test description');
    expect(dto.priority).toBe('high');
    expect(dto.status).toBe('in_progress');
    expect(dto.deadline).toBe(deadline.toISOString());
    expect(dto.createdAt).toBe(NOW.toISOString());
    expect(dto.updatedAt).toBe(NOW.toISOString());
    expect(dto.reminderType).toBe('before');
    expect(dto.reminderLeadTime).toBe(15);
  });
});
