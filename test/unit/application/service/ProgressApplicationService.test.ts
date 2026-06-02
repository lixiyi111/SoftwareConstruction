/**
 * ProgressApplicationService — progress reporting tests.
 *
 * Covers:
 * 1. Empty/no-list boundary (returns all zeros, not NaN)
 * 2. Full lifecycle with tasks in mixed statuses
 * 3. Report reflects mutations after task operations
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ProgressApplicationService } from '../../../../src/application/index.js';
import { InMemoryTaskListRepository } from '../../../../src/infrastructure/index.js';
import {
  TaskListId,
  UserId,
  TaskList,
  Task,
  TaskId,
  TaskName,
  Description,
  Priority,
  TaskStatus,
  ReminderPolicy,
} from '../../../../src/domain/index.js';

const LIST_ID = '00000000-0000-0000-0000-000000000001';
const USER_ID = '00000000-0000-0000-0000-000000000002';
const NOW = new Date('2026-01-15T10:00:00Z');

function createTask(id: string, name: string, status: TaskStatus): Task {
  return new Task(
    new TaskId(id),
    new TaskName(name),
    new Description(''),
    Priority.default(),
    status,
    null,
    ReminderPolicy.none(),
    NOW,
    NOW,
  );
}

describe('ProgressApplicationService', () => {
  let repo: InMemoryTaskListRepository;
  let service: ProgressApplicationService;

  beforeEach(() => {
    repo = new InMemoryTaskListRepository();
    service = new ProgressApplicationService(repo);
  });

  describe('when no task list exists', () => {
    it('should return all zeros with 0% completion rate', () => {
      const report = service.getProgressReport();

      expect(report.total).toBe(0);
      expect(report.todo).toBe(0);
      expect(report.inProgress).toBe(0);
      expect(report.done).toBe(0);
      expect(report.cancelled).toBe(0);
      expect(report.completionRate).toBe(0);
    });
  });

  describe('when task list is empty', () => {
    beforeEach(() => {
      const listId = new TaskListId(LIST_ID);
      const userId = new UserId(USER_ID);
      const taskList = new TaskList(listId, userId);
      repo.save(taskList);
    });

    it('should return zero total and 0% completion rate', () => {
      const report = service.getProgressReport();

      expect(report.total).toBe(0);
      expect(report.done).toBe(0);
      expect(report.completionRate).toBe(0);
    });
  });

  describe('with tasks in various statuses', () => {
    beforeEach(() => {
      const listId = new TaskListId(LIST_ID);
      const userId = new UserId(USER_ID);
      const taskList = new TaskList(listId, userId);

      taskList.addTask(createTask(
        'a0000000-0000-0000-0000-000000000001',
        'Done task',
        TaskStatus.done(),
      ));
      taskList.addTask(createTask(
        'b0000000-0000-0000-0000-000000000002',
        'Todo task',
        TaskStatus.todo(),
      ));
      taskList.addTask(createTask(
        'c0000000-0000-0000-0000-000000000003',
        'In progress task',
        TaskStatus.inProgress(),
      ));
      taskList.addTask(createTask(
        'd0000000-0000-0000-0000-000000000004',
        'Cancelled task',
        TaskStatus.cancelled(),
      ));

      repo.save(taskList);
    });

    it('should calculate correct totals per status', () => {
      const report = service.getProgressReport();

      expect(report.total).toBe(4);
      expect(report.todo).toBe(1);
      expect(report.inProgress).toBe(1);
      expect(report.done).toBe(1);
      expect(report.cancelled).toBe(1);
    });

    it('should calculate completion rate as done/total', () => {
      const report = service.getProgressReport();

      // 1 done out of 4 total = 25%
      expect(report.completionRate).toBe(25);
    });

    it('should return 100% when all tasks are done', () => {
      // Replace with all-done list
      const listId = new TaskListId(LIST_ID);
      const userId = new UserId(USER_ID);
      const allDone = new TaskList(listId, userId);
      allDone.addTask(createTask(
        'a0000000-0000-0000-0000-000000000001',
        'Done A',
        TaskStatus.done(),
      ));
      allDone.addTask(createTask(
        'b0000000-0000-0000-0000-000000000002',
        'Done B',
        TaskStatus.done(),
      ));
      repo.save(allDone);

      const report = service.getProgressReport();
      expect(report.total).toBe(2);
      expect(report.done).toBe(2);
      expect(report.completionRate).toBe(100);
    });

    it('should reflect task status changes after mutation', () => {
      // Complete the todo task (todo → in_progress → done)
      const taskList = repo.findById(new TaskListId(LIST_ID))!;
      const task = taskList.getTask(new TaskId('b0000000-0000-0000-0000-000000000002'));
      task.transitionStatus(TaskStatus.inProgress());
      task.transitionStatus(TaskStatus.done());
      repo.save(taskList);

      const report = service.getProgressReport();
      expect(report.todo).toBe(0);
      expect(report.done).toBe(2);
      expect(report.completionRate).toBe(50); // 2/4
    });
  });
});
