import { describe, it, expect } from 'vitest';
import { TaskStatus, DomainError } from '../../../../src/domain/index.js';

describe('TaskStatus', () => {
  describe('creation', () => {
    it('should create from valid strings', () => {
      expect(TaskStatus.fromString('todo').value).toBe('todo');
      expect(TaskStatus.fromString('in_progress').value).toBe('in_progress');
      expect(TaskStatus.fromString('done').value).toBe('done');
      expect(TaskStatus.fromString('cancelled').value).toBe('cancelled');
    });

    it('should throw for invalid strings', () => {
      expect(() => TaskStatus.fromString('invalid')).toThrow(DomainError);
    });
  });

  describe('state transitions', () => {
    it('todo → in_progress should succeed', () => {
      const result = TaskStatus.todo().transitionTo(TaskStatus.inProgress());
      expect(result.value).toBe('in_progress');
    });

    it('todo → cancelled should succeed', () => {
      const result = TaskStatus.todo().transitionTo(TaskStatus.cancelled());
      expect(result.value).toBe('cancelled');
    });

    it('in_progress → done should succeed', () => {
      const result = TaskStatus.inProgress().transitionTo(TaskStatus.done());
      expect(result.value).toBe('done');
    });

    it('in_progress → cancelled should succeed', () => {
      const result = TaskStatus.inProgress().transitionTo(TaskStatus.cancelled());
      expect(result.value).toBe('cancelled');
    });

    it('done → anything should throw', () => {
      const done = TaskStatus.done();
      expect(() => done.transitionTo(TaskStatus.todo())).toThrow(DomainError);
      expect(() => done.transitionTo(TaskStatus.inProgress())).toThrow(DomainError);
      expect(() => done.transitionTo(TaskStatus.cancelled())).toThrow(DomainError);
    });

    it('cancelled → anything should throw', () => {
      const cancelled = TaskStatus.cancelled();
      expect(() => cancelled.transitionTo(TaskStatus.todo())).toThrow(DomainError);
      expect(() => cancelled.transitionTo(TaskStatus.inProgress())).toThrow(DomainError);
      expect(() => cancelled.transitionTo(TaskStatus.done())).toThrow(DomainError);
    });
  });

  describe('isTerminal', () => {
    it('done and cancelled are terminal', () => {
      expect(TaskStatus.done().isTerminal()).toBe(true);
      expect(TaskStatus.cancelled().isTerminal()).toBe(true);
    });

    it('todo and in_progress are not terminal', () => {
      expect(TaskStatus.todo().isTerminal()).toBe(false);
      expect(TaskStatus.inProgress().isTerminal()).toBe(false);
    });
  });
});
