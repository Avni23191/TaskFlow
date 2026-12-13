import { PendingReviewQueueItemDto, TaskSummaryDto } from './tasks.js';

export interface ActivityEventDto {
  id: string;
  actorId: string | null;
  actorName: string;
  eventType: string;
  targetType: string;
  targetId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface DashboardSummaryDto {
  assignedToMeCount: number;
  pendingAcceptanceCount: number;
  ongoingAssignedCount: number;
  pendingReviewsCount: number;
  dueSoonCount: number;
  overdueCount: number;
  unreadNotificationsCount: number;
  pendingReviews: PendingReviewQueueItemDto[];
  urgentDueTasks: TaskSummaryDto[];
}
