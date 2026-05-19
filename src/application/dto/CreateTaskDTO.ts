export interface CreateTaskDTO {
  readonly taskListId: string;
  readonly name: string;
  readonly description?: string;
}
