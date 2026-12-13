import { NotificationCategory } from '@prisma/client';
import { prisma } from '../../prisma.js';
import { expireStaleAssignments } from '../tasks/tasks.service.js';
import { notificationsService } from '../notifications/notifications.service.js';
import { activityService } from '../activity/activity.service.js';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export const jobsService = {
  /**
   * Durable periodic sweep for:
   * 1. Assignment 3-day expiry (Phase 0 Rules 29-31, 83)
   * 2. Overdue task detection & weekly overdue reminders (Phase 0 Rules 90-94)
   * 3. Notification 30-day archive & Recently Deleted purge (Phase 0 Rules 102, 107)
   */
  async runPeriodicSweep() {
    try {
      await expireStaleAssignments();
      await this.processOverdueTasks();
      await notificationsService.runLifecycleMaintenance();
    } catch (error) {
      console.error('[BackgroundJobs] Periodic sweep error:', error);
    }
  },

  async processOverdueTasks() {
    const now = new Date();
    const weekAgo = new Date(now.getTime() - SEVEN_DAYS_MS);

    const candidateTasks = await prisma.task.findMany({
      where: {
        dueDate: { lt: now },
        OR: [
          { deletedAt: null },
          { continueNotificationsWhileDeleted: true },
        ],
      },
      include: {
        assignments: {
          where: {
            status: { notIn: ['REMOVED', 'EXPIRED', 'DECLINED', 'APPROVED'] },
          },
        },
      },
    });

    for (const task of candidateTasks) {
      if (task.assignments.length === 0) continue; // No unapproved active assignees

      const needsInitialNotice = !task.overdueEventRecorded;
      const needsWeeklyReminder =
        task.overdueEventRecorded &&
        (!task.lastOverdueReminderAt || task.lastOverdueReminderAt <= weekAgo);

      if (!needsInitialNotice && !needsWeeklyReminder) continue;

      await prisma.$transaction(async (tx) => {
        await tx.task.update({
          where: { id: task.id },
          data: {
            overdueEventRecorded: true,
            lastOverdueReminderAt: now,
          },
        });

        const title = needsInitialNotice ? 'Task Overdue' : 'Weekly Overdue Reminder';
        const message = `"${task.title}" is past its due date and still has unapproved work.`;

        await notificationsService.deliver(tx, {
          recipientId: task.creatorId,
          category: NotificationCategory.DEADLINE,
          title,
          message,
          targetType: 'TASK',
          targetId: task.id,
        });

        for (const a of task.assignments) {
          if (a.assigneeId === task.creatorId) continue;
          await notificationsService.deliver(tx, {
            recipientId: a.assigneeId,
            category: NotificationCategory.DEADLINE,
            title,
            message,
            targetType: 'TASK',
            targetId: task.id,
          });
        }

        if (needsInitialNotice) {
          await activityService.recordEvent(tx, {
            actorId: null,
            eventType: 'TASK_MARKED_OVERDUE',
            targetType: 'TASK',
            targetId: task.id,
            metadata: { taskTitle: task.title },
          });
        }
      });
    }
  },

  startWorker(intervalMs: number = 60_000) {
    // Run an initial sweep shortly after boot, then on interval
    const initialTimer = setTimeout(() => {
      void this.runPeriodicSweep();
    }, 3000);
    initialTimer.unref();

    const timer = setInterval(() => {
      void this.runPeriodicSweep();
    }, intervalMs);
    timer.unref();
    return timer;
  },
};
