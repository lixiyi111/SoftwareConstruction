import { describe, it, expect, beforeEach } from 'vitest';
import { TaskList, TaskListId, UserId, TaskId, TaskName, Description, Priority, TaskStatus, ReminderPolicy, Task, DomainError } from '../../../../src/domain/index.js';

function createSampleTask(id: string, name: string): Task {
  const now = new Date('2026-01-15T10:00:00Z');
  return new Task(
    new TaskId(id),
    new TaskName(name),
    new Description(''),
    Priority.default(),
    TaskStatus.todo(),
    null,
    ReminderPolicy.none(),
    now,
    now,
  );
}

describe('TaskList', () => {
  let taskList: TaskList;

  beforeEach(() => {
    taskList = new TaskList(
      new TaskListId('00000000-0000-0000-0000-000000000001'),
      new UserId('00000000-0000-0000-0000-000000000002'),
    );
  });

  describe('addTask', () => {
    it('should add a task', () => {
      taskList.addTask(createSampleTask('a0000000-0000-0000-0000-000000000001', 'Task 1'));
      expect(taskList.tasks.length).toBe(1);
    });

    it('should reject duplicate task id', () => {
      taskList.addTask(createSampleTask('a0000000-0000-0000-0000-000000000001', 'Task 1'));
      expect(() =>
        taskList.addTask(createSampleTask('a0000000-0000-0000-0000-000000000001', 'Task 2')),
      ).toThrow(DomainError);
    });
  });

  describe('getTask', () => {
    it('should retrieve a task by id', () => {
      taskList.addTask(createSampleTask('a0000000-0000-0000-0000-000000000001', 'Task 1'));
      const task = taskList.getTask(new TaskId('a0000000-0000-0000-0000-000000000001'));
      expect(task.name.value).toBe('Task 1');
    });

    it('should throw for missing task', () => {
      expect(() =>
        taskList.getTask(new TaskId('b0000000-0000-0000-0000-000000000001')),
      ).toThrow(DomainError);
    });
  });

  describe('computeProgressReport', () => {
    it('should return zero rate for empty list', () => {
      const report = taskList.computeProgressReport();
      expect(report.total).toBe(0);
      expect(report.completionRate).toBe(0);
    });

    it('should calculate correct rates', () => {
      taskList.addTask(createSampleTask('a0000000-0000-0000-0000-000000000001', 'T1'));
      taskList.addTask(createSampleTask('b0000000-0000-0000-0000-000000000001', 'T2'));
      taskList.addTask(createSampleTask('c0000000-0000-0000-0000-000000000001', 'T3'));

      // Mark one as done (todo → in_progress → done)
      const task = taskList.getTask(new TaskId('a0000000-0000-0000-0000-000000000001'));
      task.transitionStatus(TaskStatus.inProgress());
      task.transitionStatus(TaskStatus.done());

      const report = taskList.computeProgressReport();
      expect(report.total).toBe(3);
      expect(report.done).toBe(1);
      expect(report.completionRate).toBe(33);
    });
  });

  describe('removeTask', () => {
    it('should remove a task by id', () => {
      taskList.addTask(createSampleTask('a0000000-0000-0000-0000-000000000001', 'Task A'));
      taskList.addTask(createSampleTask('b0000000-0000-0000-0000-000000000001', 'Task B'));
      expect(taskList.tasks.length).toBe(2);

      taskList.removeTask(new TaskId('a0000000-0000-0000-0000-000000000001'));
      expect(taskList.tasks.length).toBe(1);
      expect(taskList.tasks[0].name.value).toBe('Task B');
    });

    it('should throw when removing non-existent task', () => {
      expect(() =>
        taskList.removeTask(new TaskId('ffffffff-0000-0000-0000-000000000001')),
      ).toThrow(DomainError);
    });
  });

  describe('findTasks — filtering', () => {
    beforeEach(() => {
      const now = new Date('2026-01-15T10:00:00Z');

      const t1 = new Task(
        new TaskId('a0000000-0000-0000-0000-000000000001'),
        new TaskName('High todo'),
        new Description(''),
        Priority.fromString('high'),
        TaskStatus.todo(),
        null,
        ReminderPolicy.none(),
        now, now,
      );
      const t2 = new Task(
        new TaskId('b0000000-0000-0000-0000-000000000002'),
        new TaskName('Med in_progress'),
        new Description(''),
        Priority.fromString('medium'),
        TaskStatus.inProgress(),
        null,
        ReminderPolicy.none(),
        now, now,
      );
      const t3 = new Task(
        new TaskId('c0000000-0000-0000-0000-000000000003'),
        new TaskName('Low done'),
        new Description(''),
        Priority.fromString('low'),
        TaskStatus.done(),
        null,
        ReminderPolicy.none(),
        now, now,
      );
      taskList.addTask(t1);
      taskList.addTask(t2);
      taskList.addTask(t3);
    });

    it('should return all tasks when no filter', () => {
      const result = taskList.findTasks();
      expect(result).toHaveLength(3);
    });

    it('should filter by status', () => {
      const result = taskList.findTasks({ status: TaskStatus.inProgress() });
      expect(result).toHaveLength(1);
      expect(result[0].name.value).toBe('Med in_progress');
    });

    it('should filter by priority', () => {
      const result = taskList.findTasks({ priority: Priority.fromString('high') });
      expect(result).toHaveLength(1);
      expect(result[0].name.value).toBe('High todo');
    });

    it('should combine status and priority filters', () => {
      const result = taskList.findTasks({
        status: TaskStatus.todo(),
        priority: Priority.fromString('high'),
      });
      expect(result).toHaveLength(1);
      expect(result[0].name.value).toBe('High todo');
    });

    it('should return empty when no match', () => {
      const result = taskList.findTasks({ status: TaskStatus.cancelled() });
      expect(result).toHaveLength(0);
    });
  });

  describe('findTasks — sorting', () => {
    const T0 = new Date('2026-01-10T10:00:00Z');
    const T1 = new Date('2026-01-15T10:00:00Z');
    const T2 = new Date('2026-01-20T10:00:00Z');

    beforeEach(() => {
      // Add in non-sorted order
      const tasks = [
        new Task(
          new TaskId('c0000000-0000-0000-0000-000000000003'),
          new TaskName('Latest'),
          new Description(''),
          Priority.fromString('low'),
          TaskStatus.todo(),
          T2,
          ReminderPolicy.none(),
          T2, T2,
        ),
        new Task(
          new TaskId('a0000000-0000-0000-0000-000000000001'),
          new TaskName('Earliest'),
          new Description(''),
          Priority.fromString('high'),
          TaskStatus.todo(),
          T0,
          ReminderPolicy.none(),
          T0, T0,
        ),
        new Task(
          new TaskId('b0000000-0000-0000-0000-000000000002'),
          new TaskName('Middle'),
          new Description(''),
          Priority.fromString('medium'),
          TaskStatus.todo(),
          T1,
          ReminderPolicy.none(),
          T1, T1,
        ),
      ];
      for (const t of tasks) taskList.addTask(t);
    });

    it('should sort by createdAt ascending', () => {
      const result = taskList.findTasks(undefined, { field: 'createdAt', direction: 'asc' });
      expect(result[0].name.value).toBe('Earliest');
      expect(result[2].name.value).toBe('Latest');
    });

    it('should sort by createdAt descending', () => {
      const result = taskList.findTasks(undefined, { field: 'createdAt', direction: 'desc' });
      expect(result[0].name.value).toBe('Latest');
      expect(result[2].name.value).toBe('Earliest');
    });

    it('should sort by deadline ascending (nulls last)', () => {
      // Add a task with null deadline
      const noDeadline = new Task(
        new TaskId('d0000000-0000-0000-0000-000000000004'),
        new TaskName('No deadline'),
        new Description(''),
        Priority.default(),
        TaskStatus.todo(),
        null,
        ReminderPolicy.none(),
        T1, T1,
      );
      taskList.addTask(noDeadline);

      const result = taskList.findTasks(undefined, { field: 'deadline', direction: 'asc' });
      expect(result[0].name.value).toBe('Earliest');
      expect(result[3].name.value).toBe('No deadline'); // nulls at end
    });

    it('should sort by priority ascending (0=low, 1=med, 2=high)', () => {
      const result = taskList.findTasks(undefined, { field: 'priority', direction: 'asc' });
      expect(result[0].priority.value).toBe('low');
      expect(result[2].priority.value).toBe('high');
    });

    it('should sort by priority descending', () => {
      const result = taskList.findTasks(undefined, { field: 'priority', direction: 'desc' });
      expect(result[0].priority.value).toBe('high');
      expect(result[2].priority.value).toBe('low');
    });
  });

  describe('findTasks — filter + sort combination', () => {
    it('should filter by status and sort by createdAt', () => {
      const t1 = new Task(
        new TaskId('a0000000-0000-0000-0000-000000000001'),
        new TaskName('Old todo'),
        new Description(''),
        Priority.default(),
        TaskStatus.todo(),
        null,
        ReminderPolicy.none(),
        new Date('2026-01-01T10:00:00Z'),
        new Date('2026-01-01T10:00:00Z'),
      );
      const t2 = new Task(
        new TaskId('b0000000-0000-0000-0000-000000000002'),
        new TaskName('New todo'),
        new Description(''),
        Priority.default(),
        TaskStatus.todo(),
        null,
        ReminderPolicy.none(),
        new Date('2026-01-15T10:00:00Z'),
        new Date('2026-01-15T10:00:00Z'),
      );
      const t3 = new Task(
        new TaskId('c0000000-0000-0000-0000-000000000003'),
        new TaskName('In progress'),
        new Description(''),
        Priority.default(),
        TaskStatus.inProgress(),
        null,
        ReminderPolicy.none(),
        new Date('2026-01-10T10:00:00Z'),
        new Date('2026-01-10T10:00:00Z'),
      );
      taskList.addTask(t1);
      taskList.addTask(t2);
      taskList.addTask(t3);

      const result = taskList.findTasks(
        { status: TaskStatus.todo() },
        { field: 'createdAt', direction: 'desc' },
      );
      expect(result).toHaveLength(2);
      expect(result[0].name.value).toBe('New todo');
      expect(result[1].name.value).toBe('Old todo');
    });
  });

  describe('tasks getter — immutability', () => {
    it('should return an array, not internal Map reference', () => {
      const t = createSampleTask('a0000000-0000-0000-0000-000000000001', 'Task');
      taskList.addTask(t);

      const external = taskList.tasks;
      // Modifying the returned array should not affect the aggregate
      external.pop();
      expect(taskList.tasks.length).toBe(1);
    });
  });

  describe('checkReminders', () => {
    it('should return due reminders', () => {
      const now = new Date('2026-01-15T10:00:00Z');
      const task = new Task(
        new TaskId('a0000000-0000-0000-0000-000000000001'),
        new TaskName('Urgent'),
        new Description(''),
        Priority.default(),
        TaskStatus.todo(),
        new Date('2026-01-15T10:00:00Z'),
        ReminderPolicy.atDeadline(),
        now,
        now,
      );
      taskList.addTask(task);

      const reminders = taskList.checkReminders(new Date('2026-01-15T10:00:00Z'));
      expect(reminders).toHaveLength(1);
      expect(reminders[0].taskName).toBe('Urgent');
      expect(reminders[0].reminderType).toBe('at_deadline');
    });

    it('should skip terminal tasks', () => {
      const now = new Date('2026-01-15T10:00:00Z');
      const task = new Task(
        new TaskId('a0000000-0000-0000-0000-000000000001'),
        new TaskName('Done task'),
        new Description(''),
        Priority.default(),
        TaskStatus.done(),
        new Date('2026-01-15T09:00:00Z'),
        ReminderPolicy.atDeadline(),
        now,
        now,
      );
      taskList.addTask(task);

      const reminders = taskList.checkReminders(new Date('2026-01-15T10:00:00Z'));
      expect(reminders).toHaveLength(0);
    });
  });
});
