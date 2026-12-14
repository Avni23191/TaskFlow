import { AssignmentStatus, NotificationCategory, Prisma, TaskPriority, TaskVisibility } from '@prisma/client';
import {
  CreateTaskInput,
  RestoreTaskInput,
  TaskAssignmentDto,
  TaskCommentDto,
  TaskDetailDto,
  TaskSummaryDto,
  UpdateTaskInput,
} from '@taskflow/contracts';
import { prisma } from '../../prisma.js';
import { AppError } from '../../errors/AppError.js';
import { activityService, DbClient } from '../activity/activity.service.js';
import { notificationsService } from '../notifications/notifications.service.js';
import { contactsService } from '../contacts/contacts.service.js';
import { canonicalUserPair } from '../../utils/crypto.js';

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const EXPIRY_SWEEP_COOLDOWN_MS = 30 * 1000;
const INACTIVE_STATUSES: AssignmentStatus[] = ['REMOVED', 'EXPIRED', 'DECLINED'];

let lastExpirySweepAt = 0;
let inFlightExpirySweep: Promise<void> | null = null;

export async function expireStaleAssignments(db: DbClient = prisma, force = false) {
  if (db === prisma && !force) {
    if (inFlightExpirySweep) {
      return inFlightExpirySweep;
    }
    if (Date.now() - lastExpirySweepAt < EXPIRY_SWEEP_COOLDOWN_MS) {
      return;
    }
  }

  const runSweep = async () => {
    const now = new Date();
    const stale = await db.taskAssignment.findMany({
      where: {
        status: 'PENDING_ACCEPTANCE',
        expiresAt: { lte: now },
      },
      include: {
        task: true,
        assignee: { include: { profile: true } },
      },
    });

    for (const item of stale) {
      const updated = await db.taskAssignment.updateMany({
        where: {
          id: item.id,
          status: 'PENDING_ACCEPTANCE',
          expiresAt: { lte: now },
        },
        data: { status: 'EXPIRED' },
      });

      if (updated.count === 1) {
        const assigneeName = item.assignee.profile?.displayName || item.assignee.email;
        await notificationsService.deliver(db, {
          recipientId: item.task.creatorId,
          category: NotificationCategory.ASSIGNMENT,
          title: 'Assignment Expired',
          message: `${assigneeName} did not accept "${item.task.title}" within 3 days. The assignment has expired.`,
          targetType: 'TASK',
          targetId: item.taskId,
        });

        await notificationsService.deliver(db, {
          recipientId: item.assigneeId,
          category: NotificationCategory.ASSIGNMENT,
          title: 'Assignment Expired',
          message: `Your assignment on "${item.task.title}" expired because it was not accepted within 3 days.`,
          targetType: 'TASK',
          targetId: item.taskId,
        });

        await activityService.recordEvent(db, {
          actorId: null,
          eventType: 'ASSIGNMENT_EXPIRED',
          targetType: 'TASK',
          targetId: item.taskId,
          metadata: {
            taskTitle: item.task.title,
            assigneeId: item.assigneeId,
            assigneeName,
          },
        });
      }
    }

    if (db === prisma) {
      lastExpirySweepAt = Date.now();
    }
  };

  if (db !== prisma) {
    return runSweep();
  }

  inFlightExpirySweep = runSweep().finally(() => {
    inFlightExpirySweep = null;
  });
  return inFlightExpirySweep;
}

export type CollaborationState = {
  isContactRemoved: boolean;
  isCollaborationPaused: boolean;
};

export type CollaborationLookupMap = Map<string, CollaborationState>;

export function collaborationPairKey(creatorId: string, assigneeId: string): string {
  const [userAId, userBId] = canonicalUserPair(creatorId, assigneeId);
  return `${userAId}:${userBId}`;
}

export async function batchLoadCollaborationStates(
  db: DbClient,
  pairs: Array<{ creatorId: string; assigneeId: string }>
): Promise<CollaborationLookupMap> {
  const map: CollaborationLookupMap = new Map();
  const uniquePairs = new Map<string, [string, string]>();

  for (const { creatorId, assigneeId } of pairs) {
    if (creatorId === assigneeId) {
      map.set(collaborationPairKey(creatorId, assigneeId), {
        isContactRemoved: false,
        isCollaborationPaused: false,
      });
      continue;
    }
    const [userAId, userBId] = canonicalUserPair(creatorId, assigneeId);
    const key = `${userAId}:${userBId}`;
    if (!uniquePairs.has(key)) {
      uniquePairs.set(key, [userAId, userBId]);
    }
  }

  if (uniquePairs.size === 0) {
    return map;
  }

  const pairFilters = Array.from(uniquePairs.values()).map(([userAId, userBId]) => ({
    userAId,
    userBId,
  }));
  const reqFilters = Array.from(uniquePairs.values()).flatMap(([u1, u2]) => [
    { senderId: u1, recipientId: u2 },
    { senderId: u2, recipientId: u1 },
  ]);

  const [contacts, pendingRequests] = await Promise.all([
    db.contact.findMany({
      where: { OR: pairFilters },
      select: { userAId: true, userBId: true },
    }),
    db.contactRequest.findMany({
      where: {
        status: 'PENDING',
        OR: reqFilters,
      },
      select: { senderId: true, recipientId: true },
    }),
  ]);

  const contactSet = new Set(contacts.map((c) => `${c.userAId}:${c.userBId}`));
  const pendingSet = new Set(
    pendingRequests.map((r) => collaborationPairKey(r.senderId, r.recipientId))
  );

  for (const key of uniquePairs.keys()) {
    if (contactSet.has(key)) {
      map.set(key, { isContactRemoved: false, isCollaborationPaused: false });
    } else {
      map.set(key, {
        isContactRemoved: true,
        isCollaborationPaused: pendingSet.has(key),
      });
    }
  }

  return map;
}

export async function getCollaborationState(db: DbClient, creatorId: string, assigneeId: string) {
  if (creatorId === assigneeId) {
    return { isContactRemoved: false, isCollaborationPaused: false };
  }
  const [areContacts, hasPending] = await Promise.all([
    contactsService.areAcceptedContacts(db, creatorId, assigneeId),
    contactsService.hasPendingRequestBetween(db, creatorId, assigneeId),
  ]);
  if (areContacts) {
    return { isContactRemoved: false, isCollaborationPaused: false };
  }
  // Rule 22 & 23: If contact removed and new request is pending -> paused; if removed with no pending request -> can continue existing task
  return {
    isContactRemoved: true,
    isCollaborationPaused: hasPending,
  };
}

type FullTaskRecord = Prisma.TaskGetPayload<{
  include: {
    creator: { include: { profile: true } };
    mutes: true;
    assignments: {
      include: {
        assignee: { include: { profile: true } };
        submissions: {
          orderBy: { createdAt: 'desc' };
          include: {
            submitter: { include: { profile: true } };
            reviews: {
              orderBy: { createdAt: 'desc' };
              include: { reviewer: { include: { profile: true } } };
            };
          };
        };
      };
    };
    comments: {
      orderBy: { createdAt: 'asc' };
      include: { author: { include: { profile: true } } };
    };
  };
}>;

async function mapAssignmentDto(
  a: FullTaskRecord['assignments'][number],
  creatorId: string,
  collabLookup?: CollaborationLookupMap
): Promise<TaskAssignmentDto> {
  const cached = collabLookup?.get(collaborationPairKey(creatorId, a.assigneeId));
  const collab = cached ?? (await getCollaborationState(prisma, creatorId, a.assigneeId));
  return {
    id: a.id,
    taskId: a.taskId,
    assigneeId: a.assigneeId,
    assigneeName: a.assignee.profile?.displayName || a.assignee.email,
    assigneeEmail: a.assignee.email,
    status: a.status as unknown as TaskAssignmentDto['status'],
    acceptedAt: a.acceptedAt ? a.acceptedAt.toISOString() : null,
    expiresAt: a.expiresAt.toISOString(),
    createdAt: a.createdAt.toISOString(),
    updatedAt: a.updatedAt.toISOString(),
    isContactRemoved: collab.isContactRemoved,
    isCollaborationPaused: collab.isCollaborationPaused,
    submissions: a.submissions.map((s) => ({
      id: s.id,
      assignmentId: s.assignmentId,
      submitterId: s.submitterId,
      submitterName: s.submitter.profile?.displayName || s.submitter.email,
      cycleNumber: s.cycleNumber,
      comment: s.comment,
      state: s.state,
      withdrawnAt: s.withdrawnAt ? s.withdrawnAt.toISOString() : null,
      createdAt: s.createdAt.toISOString(),
      reviews: s.reviews.map((r) => ({
        id: r.id,
        decision: r.decision as unknown as TaskAssignmentDto['submissions'][number]['reviews'][number]['decision'],
        feedbackComment: r.feedbackComment,
        reviewerId: r.reviewerId,
        reviewerName: r.reviewer.profile?.displayName || r.reviewer.email,
        createdAt: r.createdAt.toISOString(),
      })),
    })),
  };
}

export async function mapTaskToSummary(
  task: FullTaskRecord,
  viewerId: string,
  collabLookup?: CollaborationLookupMap
): Promise<TaskSummaryDto> {
  const isCreator = task.creatorId === viewerId;
  const activeAssignments = task.assignments.filter((a) => !INACTIVE_STATUSES.includes(a.status));
  const approvedCount = activeAssignments.filter((a) => a.status === 'APPROVED').length;
  const activeCount = activeAssignments.length;
  const isCompleted = activeCount > 0 && approvedCount === activeCount;
  const rawCompletion = activeCount > 0 ? Math.round((approvedCount / activeCount) * 100) : 0;

  const canSeeSummary = isCreator || task.visibility !== 'PRIVATE';
  const myAssignmentRecord = activeAssignments.find((a) => a.assigneeId === viewerId) || null;
  const myAssignment = myAssignmentRecord
    ? await mapAssignmentDto(myAssignmentRecord, task.creatorId, collabLookup)
    : null;

  const pendingReviewCount = activeAssignments.filter((a) => a.status === 'SUBMITTED').length;
  const hasActiveWork = activeAssignments.some((a) =>
    ['ACCEPTED', 'IN_PROGRESS', 'SUBMITTED', 'CHANGES_REQUESTED'].includes(a.status)
  );
  const now = new Date();
  const isOverdue = Boolean(task.dueDate && task.dueDate < now && !isCompleted && !task.deletedAt);
  const isMuted = task.mutes.some((m) => m.userId === viewerId);

  return {
    id: task.id,
    title: task.title,
    description: task.description,
    priority: task.priority as unknown as TaskSummaryDto['priority'],
    dueDate: task.dueDate ? task.dueDate.toISOString() : null,
    visibility: task.visibility as unknown as TaskSummaryDto['visibility'],
    cycleNumber: task.cycleNumber,
    creatorId: task.creatorId,
    creatorName: task.creator.profile?.displayName || task.creator.email,
    isCreator,
    isMuted,
    isOverdue,
    isCompleted,
    completionPercentage: canSeeSummary ? rawCompletion : null,
    activeAssigneesCount: activeCount,
    approvedAssigneesCount: approvedCount,
    pendingReviewCount,
    hasActiveWork,
    myAssignment,
    deletedAt: task.deletedAt ? task.deletedAt.toISOString() : null,
    recoveryExpiresAt: task.deletedAt
      ? new Date(task.deletedAt.getTime() + SEVEN_DAYS_MS).toISOString()
      : null,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  };
}

const taskFullInclude = {
  creator: { include: { profile: true } },
  mutes: true,
  assignments: {
    include: {
      assignee: { include: { profile: true } },
      submissions: {
        orderBy: { createdAt: 'desc' as const },
        include: {
          submitter: { include: { profile: true } },
          reviews: {
            orderBy: { createdAt: 'desc' as const },
            include: { reviewer: { include: { profile: true } } },
          },
        },
      },
    },
  },
  comments: {
    orderBy: { createdAt: 'asc' as const },
    include: { author: { include: { profile: true } } },
  },
};

export const tasksService = {
  async listTasks(
    userId: string,
    query: { scope?: string; q?: string; priority?: string }
  ): Promise<TaskSummaryDto[]> {
    await expireStaleAssignments();

    const scope = query.scope || 'all';
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - SEVEN_DAYS_MS);

    let where: Prisma.TaskWhereInput = {};

    if (scope === 'deleted') {
      // Rules 54, 60-61: Only original creator can view/restore deleted tasks within 7 days
      where = {
        creatorId: userId,
        deletedAt: { not: null, gt: sevenDaysAgo },
      };
    } else if (scope === 'created') {
      where = {
        creatorId: userId,
        deletedAt: null,
      };
    } else if (scope === 'assigned') {
      where = {
        deletedAt: null,
        assignments: {
          some: {
            assigneeId: userId,
            status: { notIn: INACTIVE_STATUSES },
          },
        },
      };
    } else {
      // 'all' -> My Tasks
      where = {
        deletedAt: null,
        OR: [
          { creatorId: userId },
          {
            assignments: {
              some: {
                assigneeId: userId,
                status: { notIn: INACTIVE_STATUSES },
              },
            },
          },
        ],
      };
    }

    if (query.priority && Object.values(TaskPriority).includes(query.priority as TaskPriority)) {
      where.priority = query.priority as TaskPriority;
    }

    if (query.q && query.q.trim().length > 0) {
      const term = query.q.trim();
      where.AND = [
        {
          OR: [
            { title: { contains: term, mode: 'insensitive' } },
            { description: { contains: term, mode: 'insensitive' } },
          ],
        },
      ];
    }

    const tasks = await prisma.task.findMany({
      where,
      include: taskFullInclude,
      orderBy: [{ createdAt: 'desc' }],
      take: 100,
    });

    const collabPairs = tasks
      .filter((t) =>
        t.assignments.some((a) => !INACTIVE_STATUSES.includes(a.status) && a.assigneeId === userId)
      )
      .map((t) => ({ creatorId: t.creatorId, assigneeId: userId }));
    const collabLookup = await batchLoadCollaborationStates(prisma, collabPairs);

    return Promise.all(tasks.map((t) => mapTaskToSummary(t, userId, collabLookup)));
  },

  async getTaskDetail(userId: string, taskId: string): Promise<TaskDetailDto> {
    await expireStaleAssignments();

    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: taskFullInclude,
    });

    if (!task) throw AppError.notFound('Task not found');

    const isCreator = task.creatorId === userId;
    const isActiveAssignee = task.assignments.some(
      (a) => a.assigneeId === userId && !INACTIVE_STATUSES.includes(a.status)
    );

    if (task.deletedAt) {
      if (!isCreator) throw AppError.notFound('Task not found');
    } else if (!isCreator && !isActiveAssignee) {
      // Rule 25 & 40: Removed/expired/unauthorized users have no access
      throw AppError.notFound('Task not found');
    }

    // Visibility rules (Rule 41-42):
    // - Creator sees all assignments & comments
    // - FULL_PROGRESS: active assignees see all active assignments & comments
    // - SUMMARY_ONLY / PRIVATE: non-creator sees only their own assignment row; PRIVATE hides other assignees' comments
    let visibleAssignments = task.assignments;
    if (!isCreator) {
      visibleAssignments =
        task.visibility === 'FULL_PROGRESS'
          ? task.assignments.filter((a) => !INACTIVE_STATUSES.includes(a.status))
          : task.assignments.filter((a) => a.assigneeId === userId && !INACTIVE_STATUSES.includes(a.status));
    }

    const collabPairs = [
      ...visibleAssignments.map((a) => ({ creatorId: task.creatorId, assigneeId: a.assigneeId })),
      { creatorId: task.creatorId, assigneeId: userId },
    ];
    const collabLookup = await batchLoadCollaborationStates(prisma, collabPairs);

    const [summary, mappedAssignments] = await Promise.all([
      mapTaskToSummary(task, userId, collabLookup),
      Promise.all(visibleAssignments.map((a) => mapAssignmentDto(a, task.creatorId, collabLookup))),
    ]);

    const visibleComments: TaskCommentDto[] = task.comments
      .filter((c) => {
        if (isCreator || task.visibility !== 'PRIVATE') return true;
        return c.authorId === userId || c.authorId === task.creatorId;
      })
      .map((c) => ({
        id: c.id,
        taskId: c.taskId,
        authorId: c.authorId,
        authorName: c.author.profile?.displayName || c.author.email,
        content: c.content,
        createdAt: c.createdAt.toISOString(),
      }));

    return {
      ...summary,
      assignments: mappedAssignments,
      comments: visibleComments,
      continueNotificationsWhileDeleted: task.continueNotificationsWhileDeleted,
    };
  },

  async createTask(creatorId: string, input: CreateTaskInput): Promise<TaskDetailDto> {
    const uniqueAssigneeIds = Array.from(new Set(input.assigneeUserIds || []));

    // Validate all assignees are accepted contacts (or creator self-assignment per Rule 47)
    for (const assigneeId of uniqueAssigneeIds) {
      if (assigneeId !== creatorId) {
        const isContact = await contactsService.areAcceptedContacts(prisma, creatorId, assigneeId);
        if (!isContact) {
          throw AppError.forbidden('You can only assign tasks to accepted contacts or yourself.');
        }
      }
    }

    const creator = await prisma.user.findUnique({
      where: { id: creatorId },
      include: { profile: true },
    });
    const creatorName = creator?.profile?.displayName || creator?.email || 'Creator';
    const expiresAt = new Date(Date.now() + THREE_DAYS_MS);

    const createdTask = await prisma.$transaction(async (tx) => {
      const task = await tx.task.create({
        data: {
          creatorId,
          title: input.title,
          description: input.description || '',
          priority: input.priority as TaskPriority,
          dueDate: input.dueDate ? new Date(input.dueDate) : null,
          visibility: input.visibility as TaskVisibility,
        },
      });

      for (const assigneeId of uniqueAssigneeIds) {
        await tx.taskAssignment.create({
          data: {
            taskId: task.id,
            assigneeId,
            status: 'PENDING_ACCEPTANCE',
            expiresAt,
          },
        });

        await notificationsService.deliver(tx, {
          recipientId: assigneeId,
          category: NotificationCategory.ASSIGNMENT,
          title: 'New Task Assigned',
          message: `${creatorName} assigned you "${task.title}". Please accept within 3 days.`,
          targetType: 'TASK',
          targetId: task.id,
        });
      }

      await activityService.recordEvent(tx, {
        actorId: creatorId,
        eventType: 'TASK_CREATED',
        targetType: 'TASK',
        targetId: task.id,
        metadata: {
          taskTitle: task.title,
          priority: task.priority,
          assigneeCount: uniqueAssigneeIds.length,
        },
      });

      return task;
    });

    return this.getTaskDetail(creatorId, createdTask.id);
  },

  async updateTask(userId: string, taskId: string, input: UpdateTaskInput): Promise<TaskDetailDto> {
    const existing = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        assignments: {
          where: { status: { notIn: INACTIVE_STATUSES } },
        },
      },
    });

    if (!existing) throw AppError.notFound('Task not found');
    // Rules 1, 17, 67: Only creator can edit task details (including while soft-deleted)
    if (existing.creatorId !== userId) {
      throw AppError.forbidden('Only the task creator can edit task details, priority, or due date.');
    }

    const now = new Date();
    const nextDueDate =
      input.dueDate === undefined ? existing.dueDate : input.dueDate ? new Date(input.dueDate) : null;

    // Rule 92: Extending overdue task due date into future clears active overdue indicator
    const shouldClearOverdue =
      nextDueDate !== null && nextDueDate > now && existing.overdueEventRecorded;

    const changedFields: string[] = [];
    if (input.title !== undefined && input.title !== existing.title) changedFields.push('title');
    if (input.description !== undefined && input.description !== existing.description) changedFields.push('description');
    if (input.priority !== undefined && input.priority !== existing.priority) changedFields.push('priority');
    if (input.dueDate !== undefined) changedFields.push('due date');
    if (input.visibility !== undefined && input.visibility !== existing.visibility) changedFields.push('visibility');

    await prisma.$transaction(async (tx) => {
      await tx.task.update({
        where: { id: taskId },
        data: {
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.priority !== undefined ? { priority: input.priority as TaskPriority } : {}),
          ...(input.dueDate !== undefined ? { dueDate: nextDueDate } : {}),
          ...(input.visibility !== undefined ? { visibility: input.visibility as TaskVisibility } : {}),
          ...(input.continueNotificationsWhileDeleted !== undefined
            ? { continueNotificationsWhileDeleted: input.continueNotificationsWhileDeleted }
            : {}),
          ...(shouldClearOverdue ? { overdueEventRecorded: false } : {}),
        },
      });

      // Rules 68-69, 76-78, 85: Notify active assignees unless deleted & creator suppressed notifications
      const shouldNotify =
        changedFields.length > 0 && (!existing.deletedAt || input.notifyAssignees === true);

      if (shouldNotify) {
        for (const a of existing.assignments) {
          if (a.assigneeId === userId) continue;
          await notificationsService.deliver(tx, {
            recipientId: a.assigneeId,
            category: NotificationCategory.STATUS_CHANGE,
            title: 'Task Updated',
            message: `Creator updated ${changedFields.join(', ')} on "${input.title ?? existing.title}".`,
            targetType: 'TASK',
            targetId: taskId,
          });
        }
      }

      await activityService.recordEvent(tx, {
        actorId: userId,
        eventType: 'TASK_UPDATED',
        targetType: 'TASK',
        targetId: taskId,
        metadata: {
          taskTitle: input.title ?? existing.title,
          changedFields,
        },
      });
    });

    return this.getTaskDetail(userId, taskId);
  },

  async deleteTask(userId: string, taskId: string) {
    const existing = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        assignments: {
          where: { status: { notIn: INACTIVE_STATUSES } },
        },
      },
    });

    if (!existing || existing.deletedAt) throw AppError.notFound('Task not found');
    if (existing.creatorId !== userId) {
      throw AppError.forbidden('Only the task creator can delete this task.');
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.task.update({
        where: { id: taskId },
        data: { deletedAt: now },
      });

      // Rule 6: Notify active assignees immediately
      for (const a of existing.assignments) {
        if (a.assigneeId === userId) continue;
        await notificationsService.deliver(tx, {
          recipientId: a.assigneeId,
          category: NotificationCategory.ASSIGNMENT,
          title: 'Task Deleted',
          message: `The task "${existing.title}" was deleted by its creator.`,
          targetType: 'TASK',
          targetId: taskId,
        });
      }

      await activityService.recordEvent(tx, {
        actorId: userId,
        eventType: 'TASK_DELETED',
        targetType: 'TASK',
        targetId: taskId,
        metadata: { taskTitle: existing.title },
      });
    });

    return {
      deletedAt: now.toISOString(),
      recoveryExpiresAt: new Date(now.getTime() + SEVEN_DAYS_MS).toISOString(),
    };
  },

  async restoreTask(userId: string, taskId: string, input: RestoreTaskInput): Promise<TaskDetailDto> {
    const existing = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        assignments: {
          where: { status: { notIn: INACTIVE_STATUSES } },
        },
      },
    });

    if (!existing || !existing.deletedAt) {
      throw AppError.notFound('Deleted task not found');
    }
    if (existing.creatorId !== userId) {
      throw AppError.forbidden('Only the original creator can restore a deleted task.');
    }

    const now = new Date();
    const recoveryCutoff = new Date(existing.deletedAt.getTime() + SEVEN_DAYS_MS);
    if (now > recoveryCutoff) {
      throw AppError.conflict('The 7-day recovery window for this task has expired.');
    }

    const isCompleted =
      existing.assignments.length > 0 && existing.assignments.every((a) => a.status === 'APPROVED');
    const isOverdue = Boolean(existing.dueDate && existing.dueDate < now && !isCompleted);

    await prisma.$transaction(async (tx) => {
      await tx.task.update({
        where: { id: taskId },
        data: {
          deletedAt: null,
          ...(input.resumeNotificationSchedule ? {} : { lastOverdueReminderAt: now }),
        },
      });

      for (const a of existing.assignments) {
        if (a.assigneeId === userId) continue;

        if (isOverdue) {
          // Rules 58 & 69: Required overdue notification always applies on restore
          await notificationsService.deliver(tx, {
            recipientId: a.assigneeId,
            category: NotificationCategory.DEADLINE,
            title: 'Restored Task Overdue',
            message: `"${existing.title}" has been restored and is currently overdue.`,
            targetType: 'TASK',
            targetId: taskId,
          });
        } else if (input.notifyAssignees) {
          await notificationsService.deliver(tx, {
            recipientId: a.assigneeId,
            category: NotificationCategory.ASSIGNMENT,
            title: 'Task Restored',
            message: `"${existing.title}" has been restored by its creator.`,
            targetType: 'TASK',
            targetId: taskId,
          });
        }
      }

      await activityService.recordEvent(tx, {
        actorId: userId,
        eventType: 'TASK_RESTORED',
        targetType: 'TASK',
        targetId: taskId,
        metadata: { taskTitle: existing.title, isOverdue },
      });
    });

    return this.getTaskDetail(userId, taskId);
  },

  async reopenTask(userId: string, taskId: string): Promise<TaskDetailDto> {
    const existing = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        assignments: {
          where: { status: { notIn: INACTIVE_STATUSES } },
        },
      },
    });

    if (!existing || existing.deletedAt) throw AppError.notFound('Task not found');
    if (existing.creatorId !== userId) {
      throw AppError.forbidden('Only the task creator can reopen a completed task.');
    }

    const isCompleted =
      existing.assignments.length > 0 && existing.assignments.every((a) => a.status === 'APPROVED');
    if (!isCompleted) {
      throw AppError.conflict('Only completed tasks (where all active assignees are approved) can be reopened.');
    }

    // Rules 52-53: Reopening starts a new cycle; active assignees return to IN_PROGRESS
    await prisma.$transaction(async (tx) => {
      await tx.task.update({
        where: { id: taskId },
        data: { cycleNumber: { increment: 1 } },
      });

      await tx.taskAssignment.updateMany({
        where: {
          taskId,
          status: 'APPROVED',
        },
        data: { status: 'IN_PROGRESS' },
      });

      for (const a of existing.assignments) {
        if (a.assigneeId === userId) continue;
        await notificationsService.deliver(tx, {
          recipientId: a.assigneeId,
          category: NotificationCategory.STATUS_CHANGE,
          title: 'Task Reopened (New Cycle)',
          message: `"${existing.title}" was reopened by the creator. Your assignment is back In Progress for a new review cycle.`,
          targetType: 'TASK',
          targetId: taskId,
        });
      }

      await activityService.recordEvent(tx, {
        actorId: userId,
        eventType: 'TASK_REOPENED',
        targetType: 'TASK',
        targetId: taskId,
        metadata: { taskTitle: existing.title, newCycleNumber: existing.cycleNumber + 1 },
      });
    });

    return this.getTaskDetail(userId, taskId);
  },

  async addAssignees(userId: string, taskId: string, assigneeUserIds: string[]): Promise<TaskDetailDto> {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: { assignments: true },
    });
    if (!task) throw AppError.notFound('Task not found');
    if (task.deletedAt) {
      throw AppError.conflict('Restore the task before changing its assignee list.'); // Rule 70
    }
    if (task.creatorId !== userId) {
      throw AppError.forbidden('Only the task creator can assign users.');
    }

    const creator = await prisma.user.findUnique({ where: { id: userId }, include: { profile: true } });
    const creatorName = creator?.profile?.displayName || creator?.email || 'Creator';
    const expiresAt = new Date(Date.now() + THREE_DAYS_MS);

    await prisma.$transaction(async (tx) => {
      for (const assigneeId of Array.from(new Set(assigneeUserIds))) {
        if (assigneeId !== userId) {
          const isContact = await contactsService.areAcceptedContacts(tx, userId, assigneeId);
          if (!isContact) {
            throw AppError.forbidden('You can only assign accepted contacts or yourself.');
          }
        }

        const existingRow = task.assignments.find((a) => a.assigneeId === assigneeId);
        if (existingRow && !INACTIVE_STATUSES.includes(existingRow.status)) {
          continue; // Already active
        }

        if (existingRow) {
          await tx.taskAssignment.update({
            where: { id: existingRow.id },
            data: { status: 'PENDING_ACCEPTANCE', acceptedAt: null, expiresAt },
          });
        } else {
          await tx.taskAssignment.create({
            data: { taskId, assigneeId, status: 'PENDING_ACCEPTANCE', expiresAt },
          });
        }

        await notificationsService.deliver(tx, {
          recipientId: assigneeId,
          category: NotificationCategory.ASSIGNMENT,
          title: 'New Task Assigned',
          message: `${creatorName} assigned you "${task.title}". Accept within 3 days.`,
          targetType: 'TASK',
          targetId: taskId,
        });

        await activityService.recordEvent(tx, {
          actorId: userId,
          eventType: 'ASSIGNEE_ADDED',
          targetType: 'TASK',
          targetId: taskId,
          metadata: { taskTitle: task.title, assigneeId },
        });
      }
    });

    return this.getTaskDetail(userId, taskId);
  },

  async removeAssignment(userId: string, assignmentId: string) {
    const assignment = await prisma.taskAssignment.findUnique({
      where: { id: assignmentId },
      include: {
        task: {
          include: {
            assignments: { where: { status: { notIn: INACTIVE_STATUSES } } },
          },
        },
        assignee: { include: { profile: true } },
      },
    });

    if (!assignment) throw AppError.notFound('Assignment not found');
    if (assignment.task.deletedAt) {
      throw AppError.conflict('Restore the task before changing its assignee list.');
    }
    if (assignment.task.creatorId !== userId) {
      throw AppError.forbidden('Only the task creator can unassign an assignee.');
    }
    if (INACTIVE_STATUSES.includes(assignment.status)) {
      throw AppError.conflict('This assignment is already inactive.');
    }

    const assigneeName = assignment.assignee.profile?.displayName || assignment.assignee.email;

    await prisma.$transaction(async (tx) => {
      await tx.taskAssignment.update({
        where: { id: assignmentId },
        data: { status: 'REMOVED' },
      });

      // Rule 3, 21, 79: Notify removed assignee and remaining active assignees
      if (assignment.assigneeId !== userId) {
        await notificationsService.deliver(tx, {
          recipientId: assignment.assigneeId,
          category: NotificationCategory.ASSIGNMENT,
          title: 'Unassigned from Task',
          message: `You were unassigned from "${assignment.task.title}".`,
          targetType: 'TASK',
          targetId: assignment.taskId,
        });
      }

      for (const other of assignment.task.assignments) {
        if (other.id === assignmentId || other.assigneeId === userId) continue;
        await notificationsService.deliver(tx, {
          recipientId: other.assigneeId,
          category: NotificationCategory.ASSIGNMENT,
          title: 'Team Assignment Changed',
          message: `${assigneeName} was removed from "${assignment.task.title}".`,
          targetType: 'TASK',
          targetId: assignment.taskId,
        });
      }

      await activityService.recordEvent(tx, {
        actorId: userId,
        eventType: 'ASSIGNEE_REMOVED',
        targetType: 'TASK',
        targetId: assignment.taskId,
        metadata: { taskTitle: assignment.task.title, assigneeId: assignment.assigneeId, assigneeName },
      });
    });
  },

  async reassign(userId: string, assignmentId: string, newAssigneeUserId: string): Promise<TaskDetailDto> {
    const oldAssignment = await prisma.taskAssignment.findUnique({
      where: { id: assignmentId },
      include: { task: true },
    });
    if (!oldAssignment) throw AppError.notFound('Assignment not found');
    if (oldAssignment.task.deletedAt) {
      throw AppError.conflict('Restore the task before changing its assignee list.');
    }
    if (oldAssignment.task.creatorId !== userId) {
      throw AppError.forbidden('Only the task creator can reassign an assignment.');
    }

    await this.removeAssignment(userId, assignmentId);
    return this.addAssignees(userId, oldAssignment.taskId, [newAssigneeUserId]);
  },

  async acceptAssignment(userId: string, assignmentId: string) {
    await expireStaleAssignments();

    const assignment = await prisma.taskAssignment.findUnique({
      where: { id: assignmentId },
      include: {
        task: true,
        assignee: { include: { profile: true } },
      },
    });

    if (!assignment || assignment.task.deletedAt) {
      throw AppError.notFound('Assignment not found');
    }
    if (assignment.assigneeId !== userId) {
      throw AppError.forbidden('Only the assigned user can accept this assignment.');
    }

    const collab = await getCollaborationState(prisma, assignment.task.creatorId, userId);
    if (collab.isCollaborationPaused) {
      throw AppError.forbidden(
        'Collaboration is paused while a new contact request is pending. Accept the contact request first.'
      );
    }

    const now = new Date();
    const updated = await prisma.taskAssignment.updateMany({
      where: {
        id: assignmentId,
        assigneeId: userId,
        status: 'PENDING_ACCEPTANCE',
        expiresAt: { gt: now },
      },
      data: {
        status: 'ACCEPTED',
        acceptedAt: now,
      },
    });

    if (updated.count !== 1) {
      throw AppError.conflict('This assignment has expired or was already accepted/updated.');
    }

    const assigneeName = assignment.assignee.profile?.displayName || assignment.assignee.email;

    await prisma.$transaction(async (tx) => {
      if (assignment.task.creatorId !== userId) {
        await notificationsService.deliver(tx, {
          recipientId: assignment.task.creatorId,
          category: NotificationCategory.ASSIGNMENT,
          title: 'Assignment Accepted',
          message: `${assigneeName} accepted the assignment on "${assignment.task.title}".`,
          targetType: 'TASK',
          targetId: assignment.taskId,
        });
      }

      await activityService.recordEvent(tx, {
        actorId: userId,
        eventType: 'ASSIGNMENT_ACCEPTED',
        targetType: 'TASK',
        targetId: assignment.taskId,
        metadata: { taskTitle: assignment.task.title, assigneeId: userId, assigneeName },
      });
    });

    return { accepted: true };
  },

  async updateProgress(userId: string, assignmentId: string, nextStatus: 'IN_PROGRESS') {
    const assignment = await prisma.taskAssignment.findUnique({
      where: { id: assignmentId },
      include: {
        task: true,
        assignee: { include: { profile: true } },
      },
    });

    if (!assignment || assignment.task.deletedAt) {
      throw AppError.notFound('Assignment not found');
    }
    if (assignment.assigneeId !== userId) {
      throw AppError.forbidden('Only the assigned user can update their progress.');
    }

    const collab = await getCollaborationState(prisma, assignment.task.creatorId, userId);
    if (collab.isCollaborationPaused) {
      throw AppError.forbidden(
        'Collaboration is paused while a new contact request is pending.'
      );
    }

    if (!['ACCEPTED', 'CHANGES_REQUESTED'].includes(assignment.status)) {
      throw AppError.conflict(
        `Cannot transition assignment to In Progress from current status (${assignment.status}).`
      );
    }

    await prisma.$transaction(async (tx) => {
      const res = await tx.taskAssignment.updateMany({
        where: {
          id: assignmentId,
          assigneeId: userId,
          status: assignment.status,
        },
        data: { status: nextStatus },
      });
      if (res.count !== 1) {
        throw AppError.conflict('Assignment status changed concurrently');
      }

      const assigneeName = assignment.assignee.profile?.displayName || assignment.assignee.email;
      if (assignment.task.creatorId !== userId) {
        await notificationsService.deliver(tx, {
          recipientId: assignment.task.creatorId,
          category: NotificationCategory.STATUS_CHANGE,
          title: 'Work Started',
          message: `${assigneeName} moved "${assignment.task.title}" to In Progress.`,
          targetType: 'TASK',
          targetId: assignment.taskId,
        });
      }

      await activityService.recordEvent(tx, {
        actorId: userId,
        eventType: 'ASSIGNMENT_IN_PROGRESS',
        targetType: 'TASK',
        targetId: assignment.taskId,
        metadata: { taskTitle: assignment.task.title, assigneeId: userId, assigneeName },
      });
    });

    return { status: nextStatus };
  },

  async createComment(userId: string, taskId: string, content: string): Promise<TaskCommentDto> {
    const task = await prisma.task.findUnique({
      where: { id: taskId },
      include: {
        assignments: {
          where: { status: { notIn: INACTIVE_STATUSES } },
        },
      },
    });

    if (!task || task.deletedAt) throw AppError.notFound('Task not found');

    const isCreator = task.creatorId === userId;
    const isActiveAssignee = task.assignments.some((a) => a.assigneeId === userId);
    if (!isCreator && !isActiveAssignee) {
      throw AppError.forbidden('Only the creator or active assignees can comment on this task.');
    }

    if (!isCreator) {
      const collab = await getCollaborationState(prisma, task.creatorId, userId);
      if (collab.isCollaborationPaused) {
        throw AppError.forbidden(
          'Collaboration is paused while a new contact request is pending.'
        );
      }
    }

    const author = await prisma.user.findUnique({ where: { id: userId }, include: { profile: true } });
    const authorName = author?.profile?.displayName || author?.email || 'User';

    const comment = await prisma.$transaction(async (tx) => {
      const created = await tx.taskComment.create({
        data: {
          taskId,
          authorId: userId,
          content,
        },
        include: {
          author: { include: { profile: true } },
        },
      });

      // Rule 86-87: When assignee comments, notify creator only. When creator comments, notify active assignees.
      if (!isCreator) {
        await notificationsService.deliver(tx, {
          recipientId: task.creatorId,
          category: NotificationCategory.COMMENT,
          title: 'New Comment on Task',
          message: `${authorName} commented on "${task.title}".`,
          targetType: 'TASK',
          targetId: taskId,
        });
      } else {
        for (const a of task.assignments) {
          if (a.assigneeId === userId) continue;
          await notificationsService.deliver(tx, {
            recipientId: a.assigneeId,
            category: NotificationCategory.COMMENT,
            title: 'Creator Commented on Task',
            message: `${authorName} commented on "${task.title}".`,
            targetType: 'TASK',
            targetId: taskId,
          });
        }
      }

      await activityService.recordEvent(tx, {
        actorId: userId,
        eventType: 'TASK_COMMENT_ADDED',
        targetType: 'TASK',
        targetId: taskId,
        metadata: { taskTitle: task.title, assigneeId: userId },
      });

      return created;
    });

    return {
      id: comment.id,
      taskId: comment.taskId,
      authorId: comment.authorId,
      authorName: comment.author.profile?.displayName || comment.author.email,
      content: comment.content,
      createdAt: comment.createdAt.toISOString(),
    };
  },
};
