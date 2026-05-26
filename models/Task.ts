import { Priority } from "./Priority";
import { TaskStatus } from "./TaskStatus";

export interface Task {
  id: string;
  title: string;
  userId: string;
  priority: Priority;
  status: TaskStatus;
  createdAt: Date;
  dueDate?: Date;
}