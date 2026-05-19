import { TaskApplicationService } from '../../application/index.js';
import { InMemoryTaskListRepository, SystemTimeProvider, CryptoIdGenerator } from '../../infrastructure/index.js';
import { TaskListId, UserId, TaskList, Task } from '../../domain/index.js';
import { TaskId, TaskName, Description, Priority, TaskStatus, ReminderPolicy } from '../../domain/index.js';

/**
 * Composition root — wires up all dependencies and provides sample seeding.
 */
export class CliApp {
  run(_args: string[]): void {
    // ── Bootstrap dependencies ─────────────────────────────
    const repo = new InMemoryTaskListRepository();
    const timeProvider = new SystemTimeProvider();
    const idGenerator = new CryptoIdGenerator();
    const taskService = new TaskApplicationService(repo, timeProvider, idGenerator);

    // ── Seed default task list ──────────────────────────────
    this.seedDefaultList(repo, idGenerator, timeProvider);

    // ── Demo: create and list tasks ─────────────────────────
    console.log('=== StudyFlow ===');

    const created = taskService.createTask({
      taskListId: '00000000-0000-0000-0000-000000000001',
      name: 'Read Domain-Driven Design',
      description: 'Chapters 1-4 this week',
    });
    console.log('Created:', created.name, `[${created.status}]`);

    const updated = taskService.transitionStatus(created.id, 'in_progress');
    console.log('Status →', updated.status);

    const tasks = taskService.listTasks();
    console.log(`\nTotal tasks: ${tasks.length}`);
    for (const t of tasks) {
      console.log(`  - ${t.name} (${t.status}, ${t.priority})`);
    }
  }

  private seedDefaultList(
    repo: InMemoryTaskListRepository,
    idGenerator: CryptoIdGenerator,
    timeProvider: SystemTimeProvider,
  ): void {
    const listId = new TaskListId('00000000-0000-0000-0000-000000000001');
    const existing = repo.findById(listId);
    if (existing) return;

    const userId = new UserId(idGenerator.generate());
    const taskList = new TaskList(listId, userId);
    const now = timeProvider.now();

    // Add a sample task so the list is never empty
    const sample = new Task(
      new TaskId(idGenerator.generate()),
      new TaskName('Sample: Setup project'),
      new Description('Initial setup task'),
      Priority.default(),
      TaskStatus.todo(),
      null,
      ReminderPolicy.none(),
      now,
      now,
    );
    taskList.addTask(sample);
    repo.save(taskList);
  }
}
