import { NotificationCategory, ReviewDecision } from '@prisma/client';
import {
  PendingReviewQueueItemDto,
  ReviewSubmissionInput,
  SubmitWorkInput,
} from '@taskflow/contracts';
import { prisma } from '../../prisma.js';
import { AppError } from '../../errors/AppError.js';
import { activityService } from '../activity/activity.service.js';
import { notificationsService } from '../notifications/notifications.service.js';
import {
  batchLoadCollaborationStates,
  collaborationPairKey,
  getCollaborationState,
} from '../tasks/tasks.service.js';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export const submissionsService = {
  async listPendingReviewQueue(creatorId: string): Promise<PendingReviewQueueItemDto[]> {
    const pendingSubmissions = await prisma.submission.findMany({
      where: {
        state: 'PENDING_REVIEW',
        assignment: {
          status: 'SUBMITTED',
          task: {
            creatorId,
            deletedAt: null,
          },
        },
      },
      include: {
        submitter: { include: { profile: true } },
        assignment: {
          include: {
            task: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
      take: 50,
    });

    const collabLookup = await batchLoadCollaborationStates(
      prisma,
      pendingSubmissions.map((sub) => ({ creatorId, assigneeId: sub.submitterId }))
    );

    const items: PendingReviewQueueItemDto[] = [];
    for (const sub of pendingSubmissions) {
      const submitterName = sub.submitter.profile?.displayName || sub.submitter.email;
      const collab = collabLookup.get(collaborationPairKey(creatorId, sub.submitterId)) ?? {
        isContactRemoved: false,
        isCollaborationPaused: false,
      };
      items.push({
        submissionId: sub.id,
        assignmentId: sub.assignmentId,
        taskId: sub.assignment.taskId,
        taskTitle: sub.assignment.task.title,
        taskPriority: sub.assignment.task.priority as unknown as PendingReviewQueueItemDto['taskPriority'],
        taskDueDate: sub.assignment.task.dueDate ? sub.assignment.task.dueDate.toISOString() : null,
        submitterId: sub.submitterId,
        submitterName,
        submitterInitials: getInitials(submitterName),
        cycleNumber: sub.cycleNumber,
        comment: sub.comment,
        submittedAt: sub.createdAt.toISOString(),
        isCreatorSelfAssignment: sub.submitterId === creatorId,
        isCollaborationPaused: collab.isCollaborationPaused,
      });
    }

    return items;
  },

  async listAllReviewsOverview(userId: string) {
    const pendingForMyReview = await this.listPendingReviewQueue(userId);

    // Also show submissions made by current user (my submitted / reviewed work)
    const mySubmissions = await prisma.submission.findMany({
      where: {
        submitterId: userId,
        assignment: {
          status: { notIn: ['REMOVED', 'EXPIRED', 'DECLINED'] },
          task: { deletedAt: null },
        },
      },
      include: {
        assignment: {
          include: {
            task: {
              include: {
                creator: { include: { profile: true } },
              },
            },
          },
        },
        reviews: {
          orderBy: { createdAt: 'desc' },
          include: {
            reviewer: { include: { profile: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    // Also past reviews performed by current user as creator
    const pastReviewedByMe = await prisma.review.findMany({
      where: {
        reviewerId: userId,
        submission: {
          assignment: {
            task: { deletedAt: null },
          },
        },
      },
      include: {
        submission: {
          include: {
            submitter: { include: { profile: true } },
            assignment: {
              include: { task: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });

    return {
      pendingForMyReview,
      mySubmissions: mySubmissions.map((s) => ({
        submissionId: s.id,
        assignmentId: s.assignmentId,
        taskId: s.assignment.taskId,
        taskTitle: s.assignment.task.title,
        creatorName:
          s.assignment.task.creator.profile?.displayName || s.assignment.task.creator.email,
        cycleNumber: s.cycleNumber,
        comment: s.comment,
        state: s.state,
        createdAt: s.createdAt.toISOString(),
        withdrawnAt: s.withdrawnAt ? s.withdrawnAt.toISOString() : null,
        latestReview: s.reviews[0]
          ? {
              id: s.reviews[0].id,
              decision: s.reviews[0].decision,
              feedbackComment: s.reviews[0].feedbackComment,
              reviewerName:
                s.reviews[0].reviewer.profile?.displayName || s.reviews[0].reviewer.email,
              createdAt: s.reviews[0].createdAt.toISOString(),
            }
          : null,
      })),
      pastReviewedByMe: pastReviewedByMe.map((r) => ({
        reviewId: r.id,
        submissionId: r.submissionId,
        taskId: r.submission.assignment.taskId,
        taskTitle: r.submission.assignment.task.title,
        submitterName:
          r.submission.submitter.profile?.displayName || r.submission.submitter.email,
        decision: r.decision,
        feedbackComment: r.feedbackComment,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  },

  async submitWork(userId: string, assignmentId: string, input: SubmitWorkInput) {
    if (input.fileIds && input.fileIds.length > 0) {
      throw AppError.badRequest(
        'File attachments are currently disabled until malware scanning is configured.'
      );
    }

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
      throw AppError.forbidden('Only the assigned user can submit work for this assignment.');
    }

    const collab = await getCollaborationState(prisma, assignment.task.creatorId, userId);
    if (collab.isCollaborationPaused) {
      throw AppError.forbidden(
        'Collaboration is paused while a new contact request is pending.'
      );
    }

    if (!['ACCEPTED', 'IN_PROGRESS', 'CHANGES_REQUESTED'].includes(assignment.status)) {
      throw AppError.conflict(
        `Cannot submit work from current assignment status (${assignment.status}).`
      );
    }

    const submitterName = assignment.assignee.profile?.displayName || assignment.assignee.email;

    // Rule 33: Allowed regardless of dueDate
    const submission = await prisma.$transaction(async (tx) => {
      const updated = await tx.taskAssignment.updateMany({
        where: {
          id: assignmentId,
          assigneeId: userId,
          status: assignment.status,
        },
        data: { status: 'SUBMITTED' },
      });

      if (updated.count !== 1) {
        throw AppError.conflict('Assignment state changed concurrently.');
      }

      const created = await tx.submission.create({
        data: {
          assignmentId,
          submitterId: userId,
          cycleNumber: assignment.task.cycleNumber,
          comment: input.comment,
          state: 'PENDING_REVIEW',
        },
      });

      // Rule 80: Only the creator is notified when work is submitted
      if (assignment.task.creatorId !== userId) {
        await notificationsService.deliver(tx, {
          recipientId: assignment.task.creatorId,
          category: NotificationCategory.REVIEW,
          title: 'Work Submitted for Review',
          message: `${submitterName} submitted deliverables for "${assignment.task.title}".`,
          targetType: 'TASK',
          targetId: assignment.taskId,
        });
      }

      await activityService.recordEvent(tx, {
        actorId: userId,
        eventType: 'SUBMISSION_CREATED',
        targetType: 'TASK',
        targetId: assignment.taskId,
        metadata: {
          taskTitle: assignment.task.title,
          submissionId: created.id,
          assigneeId: userId,
          cycleNumber: assignment.task.cycleNumber,
        },
      });

      return created;
    });

    return submission;
  },

  async withdrawSubmission(userId: string, submissionId: string) {
    const submission = await prisma.submission.findUnique({
      where: { id: submissionId },
      include: {
        assignment: { include: { task: true } },
      },
    });

    if (!submission || submission.assignment.task.deletedAt) {
      throw AppError.notFound('Submission not found');
    }
    if (submission.submitterId !== userId) {
      throw AppError.forbidden('Only the submitter can withdraw this submission.');
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      // Rules 35-36: Atomic conditional update so reviewed submissions cannot be withdrawn
      const updated = await tx.submission.updateMany({
        where: {
          id: submissionId,
          submitterId: userId,
          state: 'PENDING_REVIEW',
        },
        data: {
          state: 'WITHDRAWN',
          withdrawnAt: now,
        },
      });

      if (updated.count !== 1) {
        throw AppError.conflict('This submission has already been reviewed or withdrawn.');
      }

      await tx.taskAssignment.update({
        where: { id: submission.assignmentId },
        data: { status: 'IN_PROGRESS' },
      });

      // Rule 82: Creator is NOT notified on withdrawal, but we record activity
      await activityService.recordEvent(tx, {
        actorId: userId,
        eventType: 'SUBMISSION_WITHDRAWN',
        targetType: 'TASK',
        targetId: submission.assignment.taskId,
        metadata: {
          taskTitle: submission.assignment.task.title,
          submissionId,
          assigneeId: userId,
        },
      });
    });

    return { withdrawn: true };
  },

  async reviewSubmission(userId: string, submissionId: string, input: ReviewSubmissionInput) {
    if (input.decision === 'RETURNED' && input.feedbackComment.trim().length === 0) {
      throw AppError.badRequest('Please provide rework feedback when requesting changes.');
    }

    const submission = await prisma.submission.findUnique({
      where: { id: submissionId },
      include: {
        assignment: {
          include: {
            task: true,
          },
        },
      },
    });

    if (!submission || submission.assignment.task.deletedAt) {
      throw AppError.notFound('Submission not found');
    }

    // Rules 48-49: Only the task creator can review submissions (including self-assignment)
    if (submission.assignment.task.creatorId !== userId) {
      throw AppError.forbidden('Only the task creator can review and approve submissions.');
    }

    // Rule 36: Withdrawn or already reviewed submissions cannot be reviewed
    if (submission.state !== 'PENDING_REVIEW') {
      throw AppError.conflict('This submission is no longer pending review (it may have been withdrawn or already reviewed).');
    }

    const nextAssignmentStatus =
      input.decision === 'APPROVED' ? 'APPROVED' : 'CHANGES_REQUESTED';

    const review = await prisma.$transaction(async (tx) => {
      // Atomic conditional state transition prevents race between withdraw & review
      const consumed = await tx.submission.updateMany({
        where: {
          id: submissionId,
          state: 'PENDING_REVIEW',
        },
        data: { state: 'REVIEWED' },
      });

      if (consumed.count !== 1) {
        throw AppError.conflict('Submission state changed concurrently (withdrawn or reviewed).');
      }

      const createdReview = await tx.review.create({
        data: {
          submissionId,
          reviewerId: userId,
          decision: input.decision as ReviewDecision,
          feedbackComment: input.feedbackComment,
        },
      });

      await tx.taskAssignment.update({
        where: { id: submission.assignmentId },
        data: { status: nextAssignmentStatus },
      });

      // Rule 81 & 27: Notify ONLY the affected assignee (not creator, not other assignees)
      if (submission.submitterId !== userId) {
        const isApproved = input.decision === 'APPROVED';
        await notificationsService.deliver(tx, {
          recipientId: submission.submitterId,
          category: NotificationCategory.REVIEW,
          title: isApproved ? 'Submission Approved' : 'Changes Requested on Submission',
          message: isApproved
            ? `Your work on "${submission.assignment.task.title}" was approved!`
            : `Your submission on "${submission.assignment.task.title}" was returned for rework: "${input.feedbackComment}"`,
          targetType: 'TASK',
          targetId: submission.assignment.taskId,
        });
      }

      await activityService.recordEvent(tx, {
        actorId: userId,
        eventType: input.decision === 'APPROVED' ? 'SUBMISSION_APPROVED' : 'SUBMISSION_RETURNED',
        targetType: 'TASK',
        targetId: submission.assignment.taskId,
        metadata: {
          taskTitle: submission.assignment.task.title,
          submissionId,
          assigneeId: submission.submitterId,
          decision: input.decision,
        },
      });

      return createdReview;
    });

    return review;
  },
};
