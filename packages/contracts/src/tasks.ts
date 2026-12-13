import { z } from 'zod';
import { TaskPriority, TaskVisibility, AssignmentStatus, ReviewDecision } from './enums.js';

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
  notifyAssignees: z.boolean().optional(),
  continueNotificationsWhileDeleted: z.boolean().optional(),
});

export type UpdateTaskInput = z.infer<typeof UpdateTaskSchema>;

export const AssignUsersSchema = z.object({
  assigneeUserIds: z.array(z.string().uuid()).min(1, 'Select at least one assignee'),
});

export type AssignUsersInput = z.infer<typeof AssignUsersSchema>;

export const ReassignUserSchema = z.object({
  newAssigneeUserId: z.string().uuid('Valid user ID required'),
});

export type ReassignUserInput = z.infer<typeof ReassignUserSchema>;

export const UpdateAssignmentProgressSchema = z.object({
  status: z.enum(['IN_PROGRESS']),
});

export type UpdateAssignmentProgressInput = z.infer<typeof UpdateAssignmentProgressSchema>;

export const SubmitWorkSchema = z.object({
  comment: z.string().min(1, 'Please describe the work you are submitting').max(2000).trim(),
  fileIds: z.array(z.string().uuid()).optional().default([]),
});

export type SubmitWorkInput = z.infer<typeof SubmitWorkSchema>;

export const ReviewSubmissionSchema = z.object({
  decision: z.enum(['APPROVED', 'RETURNED']),
  feedbackComment: z.string().max(2000, 'Feedback comment must not exceed 2000 characters').trim().default(''),
});

export type ReviewSubmissionInput = z.infer<typeof ReviewSubmissionSchema>;

export const RestoreTaskSchema = z.object({
  notifyAssignees: z.boolean().default(true),
  resumeNotificationSchedule: z.boolean().default(true),
});

export type RestoreTaskInput = z.infer<typeof RestoreTaskSchema>;

export const CreateTaskCommentSchema = z.object({
  content: z.string().min(1, 'Comment cannot be empty').max(2000).trim(),
});

export type CreateTaskCommentInput = z.infer<typeof CreateTaskCommentSchema>;

export interface ReviewDto {
  id: string;
  decision: ReviewDecision;
  feedbackComment: string;
  reviewerId: string;
  reviewerName: string;
  createdAt: string;
}

export interface SubmissionDto {
  id: string;
  assignmentId: string;
  submitterId: string;
  submitterName: string;
  cycleNumber: number;
  comment: string;
  state: 'PENDING_REVIEW' | 'WITHDRAWN' | 'REVIEWED';
  withdrawnAt: string | null;
  createdAt: string;
  reviews: ReviewDto[];
}

export interface TaskAssignmentDto {
  id: string;
  taskId: string;
  assigneeId: string;
  assigneeName: string;
  assigneeEmail: string;
  status: AssignmentStatus;
  acceptedAt: string | null;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
  isContactRemoved: boolean;
  isCollaborationPaused: boolean;
  submissions: SubmissionDto[];
}

export interface TaskCommentDto {
  id: string;
  taskId: string;
  authorId: string;
  authorName: string;
  content: string;
  createdAt: string;
}

export interface TaskSummaryDto {
  id: string;
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate: string | null;
  visibility: TaskVisibility;
  cycleNumber: number;
  creatorId: string;
  creatorName: string;
  isCreator: boolean;
  isMuted: boolean;
  isOverdue: boolean;
  isCompleted: boolean;
  completionPercentage: number | null; // null if PRIVATE visibility to non-creator
  activeAssigneesCount: number;
  approvedAssigneesCount: number;
  pendingReviewCount: number;
  hasActiveWork: boolean;
  myAssignment: TaskAssignmentDto | null;
  deletedAt: string | null;
  recoveryExpiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskDetailDto extends TaskSummaryDto {
  assignments: TaskAssignmentDto[];
  comments: TaskCommentDto[];
  continueNotificationsWhileDeleted: boolean;
}

export interface PendingReviewQueueItemDto {
  submissionId: string;
  assignmentId: string;
  taskId: string;
  taskTitle: string;
  taskPriority: TaskPriority;
  taskDueDate: string | null;
  submitterId: string;
  submitterName: string;
  submitterInitials: string;
  cycleNumber: number;
  comment: string;
  submittedAt: string;
  isCreatorSelfAssignment: boolean;
  isCollaborationPaused: boolean;
}
