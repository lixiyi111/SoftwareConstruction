import { Task } from "../models/Task";
import { Priority } from "../models/Priority";

export interface CreateTaskCommand {
  title: string;
  priority: Priority;
  userId: string;
  dueDate?: Date;
}

export interface TaskService {
  createTask(input: CreateTaskCommand): Task;
  completeTask(taskId: string): Task;
  listTasksByPriority(userId: string): Task[];
  listDueTasks(userId: string, date: Date): Task[];
}
