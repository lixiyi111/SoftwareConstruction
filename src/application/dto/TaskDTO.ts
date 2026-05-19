export interface TaskDTO {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly priority: string;
  readonly status: string;
  readonly deadline: string | null;
  readonly reminderType: string;
  readonly reminderLeadTime: number | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface DueReminderDTO {
  readonly taskId: string;
  readonly taskName: string;
  readonly reminderType: string;
}
