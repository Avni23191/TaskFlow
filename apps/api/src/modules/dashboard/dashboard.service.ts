import { DashboardSummaryDto } from '@taskflow/contracts';
import { prisma } from '../../prisma.js';
import {
  batchLoadCollaborationStates,
  expireStaleAssignments,
  mapTaskToSummary,
} from '../tasks/tasks.service.js';
import { submissionsService } from '../submissions/submissions.service.js';
import { notificationsService } from '../notifications/notifications.service.js';

export const dashboardService = {
  async getSummary(userId: string): Promise<DashboardSummaryDto> {
    await expireStaleAssignments();

    const now = new Date();
    const fortyEightHoursAhead = new Date(now.getTime() + 48 * 60 * 60 * 1000);

    // Run all independent dashboard queries in parallel to minimize DB round-trips
    const [myActiveAssignments, pendingReviews, involvedTasks, unreadNotificationsCount] =
      await Promise.all([
        // 1. Assigned to Me: newly assigned (PENDING_ACCEPTANCE) + ongoing
        prisma.taskAssignment.findMany({
          where: {
            assigneeId: userId,
            status: {
              in: ['PENDING_ACCEPTANCE', 'ACCEPTED', 'IN_PROGRESS', 'SUBMITTED', 'CHANGES_REQUESTED'],
            },
            task: {
              deletedAt: null,
            },
          },
          select: {
            status: true,
          },
        }),
        // 2. Pending Reviews (for tasks I created)
        submissionsService.listPendingReviewQueue(userId),
        // 3. Due / Overdue across active tasks the user is involved in
        prisma.task.findMany({
          where: {
            deletedAt: null,
            dueDate: { not: null, lte: fortyEightHoursAhead },
            OR: [
              { creatorId: userId },
              {
                assignments: {
                  some: {
                    assigneeId: userId,
                    status: { notIn: ['REMOVED', 'EXPIRED', 'DECLINED', 'APPROVED'] },
                  },
                },
              },
            ],
          },
          include: {
            creator: { include: { profile: true } },
            mutes: true,
            assignments: {
              include: {
                assignee: { include: { profile: true } },
                submissions: {
                  orderBy: { createdAt: 'desc' },
                  include: {
                    submitter: { include: { profile: true } },
                    reviews: {
                      orderBy: { createdAt: 'desc' },
                      include: { reviewer: { include: { profile: true } } },
                    },
                  },
                },
              },
            },
            comments: {
              orderBy: { createdAt: 'asc' },
              include: { author: { include: { profile: true } } },
            },
          },
          orderBy: { dueDate: 'asc' },
          take: 25,
        }),
        // 4. Unread notifications badge count
        notificationsService.getUnreadCount(userId),
      ]);

    const pendingAcceptanceCount = myActiveAssignments.filter(
      (a) => a.status === 'PENDING_ACCEPTANCE'
    ).length;
    const ongoingAssignedCount = myActiveAssignments.filter((a) =>
      ['ACCEPTED', 'IN_PROGRESS', 'SUBMITTED', 'CHANGES_REQUESTED'].includes(a.status)
    ).length;
    const assignedToMeCount = myActiveAssignments.length;
    const pendingReviewsCount = pendingReviews.length;

    const collabPairs = involvedTasks
      .filter((t) =>
        t.assignments.some(
          (a) => !['REMOVED', 'EXPIRED', 'DECLINED'].includes(a.status) && a.assigneeId === userId
        )
      )
      .map((t) => ({ creatorId: t.creatorId, assigneeId: userId }));
    const collabLookup = await batchLoadCollaborationStates(prisma, collabPairs);

    const mappedInvolved = await Promise.all(
      involvedTasks.map((t) => mapTaskToSummary(t, userId, collabLookup))
    );
    const uncompletedDue = mappedInvolved.filter((t) => !t.isCompleted);

    const overdueCount = uncompletedDue.filter((t) => t.isOverdue).length;
    const dueSoonCount = uncompletedDue.filter((t) => !t.isOverdue).length;

    return {
      assignedToMeCount,
      pendingAcceptanceCount,
      ongoingAssignedCount,
      pendingReviewsCount,
      dueSoonCount,
      overdueCount,
      unreadNotificationsCount,
      pendingReviews,
      urgentDueTasks: uncompletedDue.slice(0, 10),
    };
  },
};
