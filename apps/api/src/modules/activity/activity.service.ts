import { Prisma } from '@prisma/client';
import { ActivityEventDto, PaginationMeta } from '@taskflow/contracts';
import { prisma } from '../../prisma.js';

export type DbClient = Prisma.TransactionClient | typeof prisma;

export const activityService = {
  async recordEvent(
    db: DbClient,
    params: {
      actorId: string | null;
      eventType: string;
      targetType: 'TASK' | 'CONTACT' | 'CONVERSATION' | 'ACCOUNT';
      targetId: string;
      metadata?: Record<string, unknown>;
    }
  ) {
    return db.activityEvent.create({
      data: {
        actorId: params.actorId,
        eventType: params.eventType,
        targetType: params.targetType,
        targetId: params.targetId,
        metadata: (params.metadata || {}) as Prisma.InputJsonValue,
      },
    });
  },

  async listForUser(
    userId: string,
    options: { page: number; pageSize: number; taskId?: string }
  ): Promise<{ items: ActivityEventDto[]; meta: PaginationMeta }> {
    const page = Math.max(1, options.page);
    const pageSize = Math.min(50, Math.max(1, options.pageSize));

    // Phase 1 §15: Activity records do not authorize access to underlying resources.
    // Find tasks the user created OR is an active assignee on.
    const accessibleTasks = await prisma.task.findMany({
      where: {
        OR: [
          { creatorId: userId },
          {
            deletedAt: null,
            assignments: {
              some: {
                assigneeId: userId,
                status: { notIn: ['REMOVED', 'EXPIRED', 'DECLINED'] },
              },
            },
          },
        ],
        ...(options.taskId ? { id: options.taskId } : {}),
      },
      select: {
        id: true,
        creatorId: true,
        visibility: true,
      },
    });

    const accessibleTaskIds = accessibleTasks.map((t) => t.id);
    const taskMetaMap = new Map(accessibleTasks.map((t) => [t.id, t]));

    const whereClause: Prisma.ActivityEventWhereInput = options.taskId
      ? {
          targetType: 'TASK',
          targetId: { in: accessibleTaskIds },
        }
      : {
          OR: [
            { targetType: 'TASK', targetId: { in: accessibleTaskIds } },
            { targetType: { not: 'TASK' }, actorId: userId },
          ],
        };

    const rawEvents = await prisma.activityEvent.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      include: {
        actor: {
          include: { profile: true },
        },
      },
      take: 250,
    });

    // Enforce PRIVATE visibility rule for non-creators on task events
    const authorizedEvents = rawEvents.filter((ev) => {
      if (ev.targetType !== 'TASK') return true;
      const taskInfo = taskMetaMap.get(ev.targetId);
      if (!taskInfo) return false;
      if (taskInfo.creatorId === userId) return true;
      if (taskInfo.visibility === 'PRIVATE') {
        const meta = (ev.metadata || {}) as Record<string, unknown>;
        const targetAssigneeId = meta.assigneeId as string | undefined;
        // Assignee only sees their own events or creator's task-level events
        if (targetAssigneeId && targetAssigneeId !== userId) return false;
        if (ev.actorId && ev.actorId !== userId && ev.actorId !== taskInfo.creatorId) return false;
      }
      return true;
    });

    const totalItems = authorizedEvents.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const offset = (page - 1) * pageSize;
    const sliced = authorizedEvents.slice(offset, offset + pageSize);

    return {
      items: sliced.map((ev) => ({
        id: ev.id,
        actorId: ev.actorId,
        actorName: ev.actor?.profile?.displayName || ev.actor?.email || 'System',
        eventType: ev.eventType,
        targetType: ev.targetType,
        targetId: ev.targetId,
        metadata: (ev.metadata || {}) as Record<string, unknown>,
        createdAt: ev.createdAt.toISOString(),
      })),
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
};
