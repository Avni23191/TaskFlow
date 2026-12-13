import { DashboardSummaryDto } from '@taskflow/contracts';
import { prisma } from '../../prisma.js';
import { expireStaleAssignments, mapTaskToSummary } from '../tasks/tasks.service.js';
import { submissionsService } from '../submissions/submissions.service.js';
import { notificationsService } from '../notifications/notifications.service.js';

export const dashboardService = {
  async getSummary(userId: string): Promise<DashboardSummaryDto> {
    await expireStaleAssignments();

    const now = new Date();
    const fortyEightHoursAhead = new Date(now.getTime() + 48 * 60 * 60 * 1000);

    // 1. Assigned to Me: newly assigned (PENDING_ACCEPTANCE) + ongoing (ACCEPTED, IN_PROGRESS, SUBMITTED, CHANGES_REQUESTED)
    const myActiveAssignments = await prisma.taskAssignment.findMany({
      where: {
        assigneeId: userId,
        status: {
          in: ['PENDING_ACCEPTANCE', 'ACCEPTED', 'IN_PROGRESS', 'SUBMITTED', 'CHANGES_REQUESTED'],
        },
        task: {
          deletedAt: null,
        },
      },
      include: {
        task: true,
      },
    });

    const pendingAcceptanceCount = myActiveAssignments.filter(
      (a) => a.status === 'PENDING_ACCEPTANCE'
    ).length;
    const ongoingAssignedCount = myActiveAssignments.filter((a) =>
      ['ACCEPTED', 'IN_PROGRESS', 'SUBMITTED', 'CHANGES_REQUESTED'].includes(a.status)
    ).length;
    const assignedToMeCount = myActiveAssignments.length;

    // 2. Pending Reviews (for tasks I created)
    const pendingReviews = await submissionsService.listPendingReviewQueue(userId);
    const pendingReviewsCount = pendingReviews.length;

    // 3. Due / Overdue across active tasks the user is involved in
    const involvedTasks = await prisma.task.findMany({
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
    });

    const mappedInvolved = await Promise.all(
      involvedTasks.map((t) => mapTaskToSummary(t, userId))
    );
    const uncompletedDue = mappedInvolved.filter((t) => !t.isCompleted);

    const overdueCount = uncompletedDue.filter((t) => t.isOverdue).length;
    const dueSoonCount = uncompletedDue.filter((t) => !t.isOverdue).length;

    // 4. Unread notifications badge count
    const unreadNotificationsCount = await notificationsService.getUnreadCount(userId);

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
