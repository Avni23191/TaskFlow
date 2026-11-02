import { z } from 'zod';
import { TaskPriority, TaskVisibility, AssignmentStatus } from './enums.js';

export const CreateTaskSchema = z.object({
  title: z.string().min(1, 'Task title is required').max(200, 'Title must not exceed 200 characters').trim(),
  description: z.string().max(5000, 'Description must not exceed 5000 characters').optional().default(''),
  priority: z.nativeEnum(TaskPriority).default(TaskPriority.MEDIUM),
  dueDate: z.string().datetime({ message: 'Due date must be a valid ISO timestamp' }).nullable().optional(),
  visibility: z.nativeEnum(TaskVisibility).default(TaskVisibility.FULL_PROGRESS),
  assigneeUserIds: z.array(z.string().uuid()).optional().default([]),
});

export type CreateTaskInput = z.infer<typeof CreateTaskSchema>;

export const UpdateTaskSchema = z.object({
  title: z.string().min(1, 'Task title cannot be empty').max(200).trim().optional(),
  description: z.string().max(5000).optional(),
  priority: z.nativeEnum(TaskPriority).optional(),
  dueDate: z.string().datetime().nullable().optional(),
  visibility: z.nativeEnum(TaskVisibility).optional(),
});

export type UpdateTaskInput = z.infer<typeof UpdateTaskSchema>;

export const SubmitWorkSchema = z.object({
  comment: z.string().max(2000, 'Comment must not exceed 2000 characters').trim().optional().default(''),
  fileIds: z.array(z.string().uuid()).optional().default([]),
});

export type SubmitWorkInput = z.infer<typeof SubmitWorkSchema>;

export const ReviewSubmissionSchema = z.object({
  decision: z.enum(['APPROVED', 'RETURNED']),
  feedbackComment: z.string().max(2000, 'Feedback comment must not exceed 2000 characters').trim(),
});

export type ReviewSubmissionInput = z.infer<typeof ReviewSubmissionSchema>;

export interface TaskSummaryDto {
  id: string;
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate: string | null;
  visibility: TaskVisibility;
  creatorId: string;
  creatorName: string;
  isCreator: boolean;
  completionPercentage: number;
  activeAssigneesCount: number;
  approvedAssigneesCount: number;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
}
