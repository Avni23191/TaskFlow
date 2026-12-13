import { NotificationCategory, Prisma } from '@prisma/client';
import {
  BulkNotificationActionInput,
  NotificationDto,
  NotificationPreferenceDto,
  PaginationMeta,
} from '@taskflow/contracts';
import { prisma } from '../../prisma.js';
import { AppError } from '../../errors/AppError.js';
import type { DbClient } from '../activity/activity.service.js';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function mapNotificationDto(n: {
  id: string;
  category: NotificationCategory;
  title: string;
  message: string;
  targetType: string | null;
  targetId: string | null;
  isRead: boolean;
  readAt: Date | null;
  isArchived: boolean;
  archivedAt: Date | null;
  isPinned: boolean;
  pinnedAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
}): NotificationDto {
  return {
    id: n.id,
    category: n.category as unknown as NotificationDto['category'],
    title: n.title,
    message: n.message,
    targetType: n.targetType,
    targetId: n.targetId,
    isRead: n.isRead,
    readAt: n.readAt ? n.readAt.toISOString() : null,
    isArchived: n.isArchived,
    archivedAt: n.archivedAt ? n.archivedAt.toISOString() : null,
    isPinned: n.isPinned,
    pinnedAt: n.pinnedAt ? n.pinnedAt.toISOString() : null,
    deletedAt: n.deletedAt ? n.deletedAt.toISOString() : null,
    recoveryExpiresAt: n.deletedAt
      ? new Date(n.deletedAt.getTime() + THIRTY_DAYS_MS).toISOString()
      : null,
    createdAt: n.createdAt.toISOString(),
  };
}

export const notificationsService = {
  /**
   * Deliver an in-app notification respecting:
   * - Rule 95-98: Task-level muting (suppresses & tracks missed count for summary on unmute)
   * - Rule 99-100: Category preferences (never deliver if disabled)
   */
  async deliver(
    db: DbClient,
    params: {
      recipientId: string;
      category: NotificationCategory;
      title: string;
      message: string;
      targetType?: string | null;
      targetId?: string | null;
    }
  ) {
    // 1. Check user's category preference (Rule 100)
    const pref = await db.notificationPreference.findUnique({
      where: {
        userId_category: {
          userId: params.recipientId,
          category: params.category,
        },
      },
    });
    if (pref && !pref.enabled) {
      return null;
    }

    // 2. Check task-level mute (Rule 96)
    if (params.targetType === 'TASK' && params.targetId) {
      const mute = await db.taskMute.findUnique({
        where: {
          userId_taskId: {
            userId: params.recipientId,
            taskId: params.targetId,
          },
        },
      });

      if (mute) {
        await db.taskMute.update({
          where: { id: mute.id },
          data: { missedCount: { increment: 1 } },
        });
        return null;
      }
    }

    return db.notification.create({
      data: {
        recipientId: params.recipientId,
        category: params.category,
        title: params.title,
        message: params.message,
        targetType: params.targetType ?? null,
        targetId: params.targetId ?? null,
      },
    });
  },

  async runLifecycleMaintenance(userId?: string) {
    const now = new Date();
    const archiveCutoff = new Date(now.getTime() - THIRTY_DAYS_MS);

    // Rule 102, 113, 114: Archive notifications older than 30 days (including pinned)
    await prisma.notification.updateMany({
      where: {
        ...(userId ? { recipientId: userId } : {}),
        deletedAt: null,
        isArchived: false,
        createdAt: { lte: archiveCutoff },
      },
      data: {
        isArchived: true,
        archivedAt: now,
      },
    });

    // Rule 107: Permanently remove Recently Deleted notifications older than 30 days
    await prisma.notification.deleteMany({
      where: {
        ...(userId ? { recipientId: userId } : {}),
        deletedAt: { lte: archiveCutoff },
      },
    });
  },

  async list(
    userId: string,
    query: {
      view?: string;
      q?: string;
      category?: string;
      readStatus?: string;
      sort?: string;
      page?: number;
      pageSize?: number;
    }
  ): Promise<{ items: NotificationDto[]; meta: PaginationMeta }> {
    await this.runLifecycleMaintenance(userId);

    const view = query.view || 'current';
    const page = Math.max(1, query.page || 1);
    const pageSize = Math.min(50, Math.max(1, query.pageSize || 15));

    const where: Prisma.NotificationWhereInput = {
      recipientId: userId,
    };

    if (view === 'deleted') {
      where.deletedAt = { not: null };
    } else if (view === 'archived') {
      where.deletedAt = null;
      where.isArchived = true;
    } else if (view === 'pinned') {
      where.deletedAt = null;
      where.isPinned = true;
    } else {
      // 'current'
      where.deletedAt = null;
      where.isArchived = false;
    }

    if (query.category && Object.values(NotificationCategory).includes(query.category as NotificationCategory)) {
      where.category = query.category as NotificationCategory;
    }

    if (view !== 'deleted') {
      if (query.readStatus === 'UNREAD') where.isRead = false;
      else if (query.readStatus === 'READ') where.isRead = true;
    }

    if (query.q && query.q.trim().length > 0) {
      const term = query.q.trim();
      where.OR = [
        { title: { contains: term, mode: 'insensitive' } },
        { message: { contains: term, mode: 'insensitive' } },
      ];
    }

    let orderBy: Prisma.NotificationOrderByWithRelationInput[] = [{ createdAt: 'desc' }];
    if (query.sort === 'oldest') {
      orderBy = [{ createdAt: 'asc' }];
    } else if (query.sort === 'category') {
      orderBy = [{ category: 'asc' }, { createdAt: 'desc' }];
    }

    const [totalItems, rows] = await Promise.all([
      prisma.notification.count({ where }),
      prisma.notification.findMany({
        where,
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

    return {
      items: rows.map(mapNotificationDto),
      meta: {
        page,
        pageSize,
        totalItems,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  },

  async getUnreadCount(userId: string) {
    return prisma.notification.count({
      where: {
        recipientId: userId,
        deletedAt: null,
        isRead: false,
      },
    });
  },

  async markRead(userId: string, notificationId: string) {
    const existing = await prisma.notification.findFirst({
      where: { id: notificationId, recipientId: userId, deletedAt: null },
    });
    if (!existing) throw AppError.notFound('Notification not found');

    const updated = await prisma.notification.update({
      where: { id: existing.id },
      data: { isRead: true, readAt: existing.readAt ?? new Date() },
    });
    return mapNotificationDto(updated);
  },

  async markAllRead(userId: string, ids?: string[]) {
    const now = new Date();
    await prisma.notification.updateMany({
      where: {
        recipientId: userId,
        deletedAt: null,
        isRead: false,
        ...(ids && ids.length > 0 ? { id: { in: ids } } : { isArchived: false }),
      },
      data: { isRead: true, readAt: now },
    });
  },

  async markUnread(userId: string, notificationId: string) {
    const existing = await prisma.notification.findFirst({
      where: { id: notificationId, recipientId: userId, deletedAt: null },
    });
    if (!existing) throw AppError.notFound('Notification not found');

    // Phase 0 Rule 130: Archived notifications remain read once opened and cannot be marked unread
    if (existing.isArchived) {
      throw AppError.conflict('Archived notifications cannot be marked as unread');
    }

    const updated = await prisma.notification.update({
      where: { id: existing.id },
      data: { isRead: false, readAt: null },
    });
    return mapNotificationDto(updated);
  },

  async archive(userId: string, notificationId: string) {
    const existing = await prisma.notification.findFirst({
      where: { id: notificationId, recipientId: userId, deletedAt: null },
    });
    if (!existing) throw AppError.notFound('Notification not found');

    const updated = await prisma.notification.update({
      where: { id: existing.id },
      data: { isArchived: true, archivedAt: new Date() },
    });
    return mapNotificationDto(updated);
  },

  async restore(userId: string, notificationId: string) {
    const existing = await prisma.notification.findFirst({
      where: { id: notificationId, recipientId: userId },
    });
    if (!existing) throw AppError.notFound('Notification not found');

    const now = new Date();
    if (existing.deletedAt !== null) {
      // Restore from Recently Deleted (Rules 119, 121, 149: preserve pinned & read/unread & archive state)
      const updated = await prisma.notification.update({
        where: { id: existing.id },
        data: { deletedAt: null },
      });
      return mapNotificationDto(updated);
    }

    if (existing.isArchived) {
      // Rule 131-132: Move back to current and restart 30-day archive window
      const updated = await prisma.notification.update({
        where: { id: existing.id },
        data: {
          isArchived: false,
          archivedAt: null,
          createdAt: now,
        },
      });
      return mapNotificationDto(updated);
    }

    return mapNotificationDto(existing);
  },

  async togglePin(userId: string, notificationId: string) {
    const existing = await prisma.notification.findFirst({
      where: { id: notificationId, recipientId: userId, deletedAt: null },
    });
    if (!existing) throw AppError.notFound('Notification not found');

    const nextPin = !existing.isPinned;
    const updated = await prisma.notification.update({
      where: { id: existing.id },
      data: {
        isPinned: nextPin,
        pinnedAt: nextPin ? new Date() : null,
      },
    });
    return mapNotificationDto(updated);
  },

  async softDelete(userId: string, notificationId: string) {
    const existing = await prisma.notification.findFirst({
      where: { id: notificationId, recipientId: userId, deletedAt: null },
    });
    if (!existing) throw AppError.notFound('Notification not found');

    const updated = await prisma.notification.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });
    return mapNotificationDto(updated);
  },

  async permanentDelete(userId: string, notificationId: string) {
    const existing = await prisma.notification.findFirst({
      where: { id: notificationId, recipientId: userId, deletedAt: { not: null } },
    });
    if (!existing) {
      throw AppError.notFound('Notification not found in Recently Deleted');
    }

    await prisma.notification.delete({ where: { id: existing.id } });
  },

  async clearAllCurrent(userId: string) {
    // Phase 0 Rules 105, 124-125: Clears current only immediately, without Recently Deleted
    await prisma.notification.deleteMany({
      where: {
        recipientId: userId,
        deletedAt: null,
        isArchived: false,
      },
    });
  },

  async restoreAllDeleted(userId: string) {
    await prisma.notification.updateMany({
      where: {
        recipientId: userId,
        deletedAt: { not: null },
      },
      data: { deletedAt: null },
    });
  },

  async permanentDeleteAllDeleted(userId: string) {
    await prisma.notification.deleteMany({
      where: {
        recipientId: userId,
        deletedAt: { not: null },
      },
    });
  },

  async bulkAction(userId: string, input: BulkNotificationActionInput) {
    const now = new Date();
    const ids = input.notificationIds;

    switch (input.action) {
      case 'ARCHIVE':
        // Rules 138-140: Archive current only, silently skip already archived, preserve pinned
        await prisma.notification.updateMany({
          where: {
            recipientId: userId,
            id: { in: ids },
            deletedAt: null,
            isArchived: false,
          },
          data: { isArchived: true, archivedAt: now },
        });
        break;

      case 'UNARCHIVE':
        // Rules 141-143: Unarchive archived only, silently skip already current, restart 30d window
        await prisma.notification.updateMany({
          where: {
            recipientId: userId,
            id: { in: ids },
            deletedAt: null,
            isArchived: true,
          },
          data: { isArchived: false, archivedAt: null, createdAt: now },
        });
        break;

      case 'DELETE':
        // Rules 147-149: Move to Recently Deleted without confirmation, preserve pinned & read state
        await prisma.notification.updateMany({
          where: {
            recipientId: userId,
            id: { in: ids },
            deletedAt: null,
          },
          data: { deletedAt: now },
        });
        break;

      case 'RESTORE':
        await prisma.notification.updateMany({
          where: {
            recipientId: userId,
            id: { in: ids },
            deletedAt: { not: null },
          },
          data: { deletedAt: null },
        });
        break;

      case 'PERMANENT_DELETE':
        await prisma.notification.deleteMany({
          where: {
            recipientId: userId,
            id: { in: ids },
            deletedAt: { not: null },
          },
        });
        break;

      case 'MARK_READ':
        await prisma.notification.updateMany({
          where: {
            recipientId: userId,
            id: { in: ids },
            deletedAt: null,
            isRead: false,
          },
          data: { isRead: true, readAt: now },
        });
        break;
    }
  },

  async getPreferences(userId: string): Promise<NotificationPreferenceDto[]> {
    const existing = await prisma.notificationPreference.findMany({
      where: { userId },
    });
    const map = new Map(existing.map((p) => [p.category, p.enabled]));

    return Object.values(NotificationCategory).map((cat) => ({
      category: cat as unknown as NotificationPreferenceDto['category'],
      enabled: map.has(cat) ? map.get(cat)! : true,
    }));
  },

  async updatePreference(userId: string, category: NotificationCategory, enabled: boolean) {
    const pref = await prisma.notificationPreference.upsert({
      where: { userId_category: { userId, category } },
      create: { userId, category, enabled },
      update: { enabled },
    });
    return {
      category: pref.category as unknown as NotificationPreferenceDto['category'],
      enabled: pref.enabled,
    };
  },

  async setTaskMute(userId: string, taskId: string, muted: boolean) {
    const task = await prisma.task.findUnique({ where: { id: taskId } });
    if (!task) throw AppError.notFound('Task not found');

    if (muted) {
      await prisma.taskMute.upsert({
        where: { userId_taskId: { userId, taskId } },
        create: { userId, taskId, missedCount: 0 },
        update: {},
      });
      return { muted: true };
    }

    const existing = await prisma.taskMute.findUnique({
      where: { userId_taskId: { userId, taskId } },
    });

    if (existing) {
      await prisma.$transaction(async (tx) => {
        await tx.taskMute.delete({ where: { id: existing.id } });
        // Rule 97: Show a summary of missed notifications on unmute rather than replaying all
        if (existing.missedCount > 0) {
          await this.deliver(tx, {
            recipientId: userId,
            category: NotificationCategory.STATUS_CHANGE,
            title: `Missed updates summary: ${task.title}`,
            message: `You missed ${existing.missedCount} notification(s) on "${task.title}" while it was muted.`,
            targetType: 'TASK',
            targetId: task.id,
          });
        }
      });
    }

    return { muted: false, missedCount: existing?.missedCount || 0 };
  },
};
