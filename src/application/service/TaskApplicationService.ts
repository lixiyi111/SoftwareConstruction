import { DomainError, TaskListId, TaskId, Priority } from '../../domain/index.js';
import { TaskStatus, ReminderPolicy } from '../../domain/index.js';
import { Task, TaskName, Description } from '../../domain/index.js';
import type { TaskListRepository, TimeProvider, IdGenerator } from '../../domain/index.js';

import type { CreateTaskDTO } from '../dto/CreateTaskDTO.js';
import type { UpdateTaskDTO } from '../dto/UpdateTaskDTO.js';
import type { TaskDTO, DueReminderDTO } from '../dto/TaskDTO.js';
import type { TaskFilterDTO } from '../dto/TaskFilterDTO.js';
import { TaskMapper } from '../mapper/TaskMapper.js';
import { FilterMapper } from '../mapper/FilterMapper.js';
import { DomainFactory } from '../factory/DomainFactory.js';

/**
 * Application service for task use-cases.
 * Orchestrates domain objects, enforces application-level transaction boundaries,
 * and converts between DTOs and domain types.
 *
 * This service is stateless — all state lives in the repository.
 */
export class TaskApplicationService {
  constructor(
    private readonly taskListRepo: TaskListRepository,
    private readonly timeProvider: TimeProvider,
    private readonly idGenerator: IdGenerator,
  ) {}

  createTask(dto: CreateTaskDTO): TaskDTO {
    const listId = new TaskListId(dto.taskListId);
    const taskList = this.getListOrThrow(listId);

    const name = DomainFactory.toTaskName(dto.name);
    const description = DomainFactory.toDescription(dto.description);
    const now = this.timeProvider.now();
    const taskId = new TaskId(this.idGenerator.generate());

    const task = new Task(
      taskId,
      name,
      description,
      Priority.default(),
      TaskStatus.todo(),
      null,
      ReminderPolicy.none(),
      now,
      now,
    );

    taskList.addTask(task);
    this.taskListRepo.save(taskList);
    return TaskMapper.toDTO(task);
  }

  updateTask(dto: UpdateTaskDTO): TaskDTO {
    const taskList = this.getDefaultList();
    const task = taskList.getTask(new TaskId(dto.taskId));

    if (dto.name !== undefined) {
      task.changeName(new TaskName(dto.name));
    }
    if (dto.description !== undefined) {
      task.changeDescription(new Description(dto.description));
    }

    this.taskListRepo.save(taskList);
    return TaskMapper.toDTO(task);
  }

  transitionStatus(taskId: string, targetStatus: string): TaskDTO {
    const taskList = this.getDefaultList();
    const task = taskList.getTask(new TaskId(taskId));
    const target = TaskStatus.fromString(targetStatus);
    task.transitionStatus(target);
    this.taskListRepo.save(taskList);
    return TaskMapper.toDTO(task);
  }

  setPriority(taskId: string, priority: string): TaskDTO {
    const taskList = this.getDefaultList();
    const task = taskList.getTask(new TaskId(taskId));
    task.changePriority(Priority.fromString(priority));
    this.taskListRepo.save(taskList);
    return TaskMapper.toDTO(task);
  }

  setDeadline(taskId: string, deadline: string | null): TaskDTO {
    const taskList = this.getDefaultList();
    const task = taskList.getTask(new TaskId(taskId));
    const date = deadline ? new Date(deadline) : null;
    task.setDeadline(date, this.timeProvider.now());
    this.taskListRepo.save(taskList);
    return TaskMapper.toDTO(task);
  }

  setReminder(
    taskId: string,
    type: string,
    leadTimeMinutes?: number,
  ): TaskDTO {
    const taskList = this.getDefaultList();
    const task = taskList.getTask(new TaskId(taskId));

    let policy: ReminderPolicy;
    switch (type) {
      case 'none':
        policy = ReminderPolicy.none();
        break;
      case 'at_deadline':
        policy = ReminderPolicy.atDeadline();
        break;
      case 'before':
        policy = ReminderPolicy.before(leadTimeMinutes ?? 0);
        break;
      default:
        throw new DomainError(`Invalid reminder type: "${type}"`);
    }

    task.changeReminderPolicy(policy);
    this.taskListRepo.save(taskList);
    return TaskMapper.toDTO(task);
  }

  listTasks(filter?: TaskFilterDTO): TaskDTO[] {
    const taskList = this.getDefaultList();
    const { filter: domainFilter, sort } = filter
      ? FilterMapper.toDomainFilter(filter)
      : {};
    return taskList.findTasks(domainFilter, sort).map(TaskMapper.toDTO);
  }

  checkReminders(): DueReminderDTO[] {
    const taskList = this.getDefaultList();
    return taskList
      .checkReminders(this.timeProvider.now())
      .map(TaskMapper.dueReminderToDTO);
  }

  private getDefaultList() {
    return this.getListOrThrow(new TaskListId('00000000-0000-0000-0000-000000000001'));
  }

  private getListOrThrow(listId: TaskListId) {
    const list = this.taskListRepo.findById(listId);
    if (!list) {
      throw new DomainError(`TaskList ${listId.value} not found`);
    }
    return list;
  }
}
