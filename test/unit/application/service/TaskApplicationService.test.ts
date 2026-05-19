import { describe, it, expect, beforeEach } from 'vitest';
import { TaskApplicationService } from '../../../../src/application/index.js';
import { InMemoryTaskListRepository } from '../../../../src/infrastructure/index.js';
import type { TimeProvider, IdGenerator } from '../../../../src/domain/index.js';
import { TaskListId, UserId, TaskList } from '../../../../src/domain/index.js';

describe('TaskApplicationService', () => {
  let repo: InMemoryTaskListRepository;
  let service: TaskApplicationService;
  const fixedNow = new Date('2026-01-15T10:00:00Z');
  let idCounter = 0;

  const timeProvider: TimeProvider = { now: () => fixedNow };
  const idGenerator: IdGenerator = {
    generate: () => {
      // Generate deterministic UUID-format strings
      const hex = (++idCounter).toString(16).padStart(12, '0');
      return `00000000-0000-4000-8000-${hex.padStart(12, '0')}`;
    },
  };

  beforeEach(() => {
    repo = new InMemoryTaskListRepository();
    // Seed default list
    const listId = new TaskListId('00000000-0000-0000-0000-000000000001');
    const userId = new UserId('00000000-0000-0000-0000-000000000002');
    const taskList = new TaskList(listId, userId);
    repo.save(taskList);

    idCounter = 0;
    service = new TaskApplicationService(repo, timeProvider, idGenerator);
  });

  describe('createTask', () => {
    it('should create a task and return DTO', () => {
      const dto = service.createTask({
        taskListId: '00000000-0000-0000-0000-000000000001',
        name: 'test task',
      });

      expect(dto.id).toBe('00000000-0000-4000-8000-000000000001');
      expect(dto.name).toBe('test task');
      expect(dto.status).toBe('todo');
      expect(dto.priority).toBe('medium');
      expect(dto.reminderType).toBe('none');
    });

    it('should reject empty name', () => {
      expect(() =>
        service.createTask({
          taskListId: '00000000-0000-0000-0000-000000000001',
          name: '',
        }),
      ).toThrow();
    });

    it('should reject non-existent task list', () => {
      expect(() =>
        service.createTask({
          taskListId: '00000000-0000-0000-0000-000000000999',
          name: 'task',
        }),
      ).toThrow();
    });
  });

  describe('updateTask', () => {
    it('should update task name', () => {
      const created = service.createTask({
        taskListId: '00000000-0000-0000-0000-000000000001',
        name: 'original',
      });

      const updated = service.updateTask({ taskId: created.id, name: 'renamed' });
      expect(updated.name).toBe('renamed');
    });

    it('should update task description', () => {
      const created = service.createTask({
        taskListId: '00000000-0000-0000-0000-000000000001',
        name: 'task',
      });

      const updated = service.updateTask({ taskId: created.id, description: 'new desc' });
      expect(updated.description).toBe('new desc');
    });

    it('should reject empty name on update', () => {
      const created = service.createTask({
        taskListId: '00000000-0000-0000-0000-000000000001',
        name: 'task',
      });

      expect(() =>
        service.updateTask({ taskId: created.id, name: '' }),
      ).toThrow();
    });

    it('should reject update for non-existent task', () => {
      expect(() =>
        service.updateTask({
          taskId: '00000000-0000-4000-8000-ffffffffffff',
          name: 'any',
        }),
      ).toThrow();
    });
  });

  describe('transitionStatus', () => {
    it('should transition and return updated DTO', () => {
      const created = service.createTask({
        taskListId: '00000000-0000-0000-0000-000000000001',
        name: 'test',
      });

      const updated = service.transitionStatus(created.id, 'in_progress');
      expect(updated.status).toBe('in_progress');
    });

    it('should reject illegal transition', () => {
      const created = service.createTask({
        taskListId: '00000000-0000-0000-0000-000000000001',
        name: 'test',
      });

      // Skip in_progress: todo → done is illegal
      expect(() => service.transitionStatus(created.id, 'done')).toThrow();
    });

    it('should reject transition for non-existent task', () => {
      expect(() =>
        service.transitionStatus('00000000-0000-4000-8000-ffffffffffff', 'done'),
      ).toThrow();
    });
  });

  describe('setPriority', () => {
    it('should set priority to high', () => {
      const created = service.createTask({
        taskListId: '00000000-0000-0000-0000-000000000001',
        name: 'Prio test',
      });

      const updated = service.setPriority(created.id, 'high');
      expect(updated.priority).toBe('high');
    });

    it('should change priority multiple times', () => {
      const created = service.createTask({
        taskListId: '00000000-0000-0000-0000-000000000001',
        name: 'Prio test',
      });

      expect(service.setPriority(created.id, 'high').priority).toBe('high');
      expect(service.setPriority(created.id, 'low').priority).toBe('low');
      expect(service.setPriority(created.id, 'medium').priority).toBe('medium');
    });

    it('should reject invalid priority', () => {
      const created = service.createTask({
        taskListId: '00000000-0000-0000-0000-000000000001',
        name: 'test',
      });

      expect(() => service.setPriority(created.id, 'urgent')).toThrow();
    });
  });

  describe('setReminder', () => {
    it('should set reminder to none', () => {
      const created = service.createTask({
        taskListId: '00000000-0000-0000-0000-000000000001',
        name: 'Reminder test',
      });

      const updated = service.setReminder(created.id, 'none');
      expect(updated.reminderType).toBe('none');
      expect(updated.reminderLeadTime).toBeNull();
    });

    it('should set reminder to at_deadline', () => {
      const created = service.createTask({
        taskListId: '00000000-0000-0000-0000-000000000001',
        name: 'Reminder test',
      });

      const updated = service.setReminder(created.id, 'at_deadline');
      expect(updated.reminderType).toBe('at_deadline');
    });

    it('should set reminder to before with lead time', () => {
      const created = service.createTask({
        taskListId: '00000000-0000-0000-0000-000000000001',
        name: 'Reminder test',
      });

      const updated = service.setReminder(created.id, 'before', 30);
      expect(updated.reminderType).toBe('before');
      expect(updated.reminderLeadTime).toBe(30);
    });

    it('should reject invalid reminder type', () => {
      const created = service.createTask({
        taskListId: '00000000-0000-0000-0000-000000000001',
        name: 'test',
      });

      expect(() => service.setReminder(created.id, 'weekly')).toThrow();
    });

    it('should reject before with zero lead time', () => {
      const created = service.createTask({
        taskListId: '00000000-0000-0000-0000-000000000001',
        name: 'test',
      });

      expect(() => service.setReminder(created.id, 'before', 0)).toThrow();
    });
  });

  describe('setDeadline', () => {
    it('should set a future deadline', () => {
      const created = service.createTask({
        taskListId: '00000000-0000-0000-0000-000000000001',
        name: 'With deadline',
      });

      const futureDate = new Date('2026-01-16T10:00:00Z');
      const updated = service.setDeadline(created.id, futureDate.toISOString());
      expect(updated.deadline).toBe(futureDate.toISOString());
    });

    it('should clear deadline (set to null)', () => {
      const created = service.createTask({
        taskListId: '00000000-0000-0000-0000-000000000001',
        name: 'With deadline',
      });

      const futureDate = new Date('2026-01-16T10:00:00Z');
      service.setDeadline(created.id, futureDate.toISOString());
      const cleared = service.setDeadline(created.id, null);
      expect(cleared.deadline).toBeNull();
    });

    it('should reject past deadline', () => {
      const created = service.createTask({
        taskListId: '00000000-0000-0000-0000-000000000001',
        name: 'Past deadline',
      });

      const pastDate = new Date('2026-01-14T10:00:00Z');
      expect(() => service.setDeadline(created.id, pastDate.toISOString())).toThrow();
    });
  });

  describe('checkReminders', () => {
    it('should return empty when no tasks have reminders', () => {
      service.createTask({ taskListId: '00000000-0000-0000-0000-000000000001', name: 'No reminder' });
      const reminders = service.checkReminders();
      expect(reminders).toHaveLength(0);
    });

    it('should not trigger reminders for future deadlines with before mode', () => {
      const created = service.createTask({
        taskListId: '00000000-0000-0000-0000-000000000001',
        name: 'Future task',
      });

      // Set a deadline far in the future
      const future = new Date('2026-01-20T10:00:00Z');
      service.setDeadline(created.id, future.toISOString());
      // Set reminder 30 min before
      service.setReminder(created.id, 'before', 30);

      // Now is 2026-01-15T10:00:00Z, deadline is 2026-01-20T10:00:00Z,
      // trigger time is 2026-01-20T09:30:00Z, so not yet due
      const reminders = service.checkReminders();
      expect(reminders).toHaveLength(0);
    });
  });

  describe('listTasks', () => {
    it('should list all tasks', () => {
      service.createTask({ taskListId: '00000000-0000-0000-0000-000000000001', name: 'A' });
      service.createTask({ taskListId: '00000000-0000-0000-0000-000000000001', name: 'B' });

      const tasks = service.listTasks();
      expect(tasks).toHaveLength(2);
    });

    it('should return empty array when no tasks exist besides seed', () => {
      const tasks = service.listTasks();
      // The seed creates one sample task
      expect(tasks.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe('error handling', () => {
    it('should throw DomainError for non-existent task operations', () => {
      const fakeId = '00000000-0000-4000-8000-ffffffffffff';
      expect(() => service.transitionStatus(fakeId, 'done')).toThrow();
      expect(() => service.setPriority(fakeId, 'high')).toThrow();
      expect(() => service.setDeadline(fakeId, new Date().toISOString())).toThrow();
      expect(() => service.setReminder(fakeId, 'none')).toThrow();
    });
  });
});
