import 'dotenv/config';
import { NotificationCategory, TaskPriority, TaskVisibility } from '@prisma/client';
import { prisma } from '../src/prisma.js';
import { hashPassword, canonicalUserPair } from '../src/utils/crypto.js';

async function main() {
  const existingUsersCount = await prisma.user.count();
  if (existingUsersCount > 0) {
    console.log('✅ Database already has users; skipping initial seed.');
    return;
  }

  console.log('🌱 Seeding TaskFlow development database...');
  const defaultPasswordHash = await hashPassword('TaskFlow123!');

  const createVerifiedUser = async (email: string, displayName: string, bio: string) => {
    return prisma.user.create({
      data: {
        email,
        passwordHash: defaultPasswordHash,
        emailVerified: true,
        isActive: true,
        profile: {
          create: {
            displayName,
            bio,
          },
        },
        preferences: {
          create: {
            theme: 'DARK',
            timezone: 'UTC',
          },
        },
        notificationPreferences: {
          createMany: {
            data: Object.values(NotificationCategory).map((category) => ({
              category,
              enabled: true,
            })),
          },
        },
      },
    });
  };

  const alex = await createVerifiedUser(
    'alex@taskflow.local',
    'Alex Vance',
    'Product Lead coordinating Q4 engineering & design reviews.'
  );
  const elena = await createVerifiedUser(
    'elena@taskflow.local',
    'Elena Rostova',
    'Senior Product Designer focused on accessible web flows.'
  );
  const marcus = await createVerifiedUser(
    'marcus@taskflow.local',
    'Marcus Chen',
    'Backend & Infrastructure Engineer.'
  );
  const priya = await createVerifiedUser(
    'priya@taskflow.local',
    'Priya Nair',
    'QA Lead & Security Reviewer.'
  );
  const sam = await createVerifiedUser(
    'sam@taskflow.local',
    'Sam Rivera',
    'Frontend Engineer.'
  );

  // Accepted Contacts: Alex <-> Elena, Alex <-> Marcus, Alex <-> Priya, Elena <-> Marcus
  const contactPairs: Array<[string, string]> = [
    [alex.id, elena.id],
    [alex.id, marcus.id],
    [alex.id, priya.id],
    [elena.id, marcus.id],
  ];

  for (const [u1, u2] of contactPairs) {
    const [userAId, userBId] = canonicalUserPair(u1, u2);
    await prisma.contact.create({ data: { userAId, userBId } });
  }

  // Pending Incoming Contact Request to Alex from Sam (so Contacts page shows live Accept/Reject)
  await prisma.contactRequest.create({
    data: {
      senderId: sam.id,
      recipientId: alex.id,
      status: 'PENDING',
    },
  });

  const now = new Date();
  const inThreeDays = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
  const inSixHours = new Date(now.getTime() + 6 * 60 * 60 * 1000);
  const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
  const inFourDays = new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000);

  // Task 1: Created by Alex, Elena submitted work for review!
  const task1 = await prisma.task.create({
    data: {
      creatorId: alex.id,
      title: 'Customer Onboarding Flow Redesign',
      description:
        'Finalize the responsive onboarding modal transitions, zero-state illustrations, and keyboard accessibility.',
      priority: TaskPriority.HIGH,
      dueDate: inFourDays,
      visibility: TaskVisibility.FULL_PROGRESS,
    },
  });

  const t1AssignElena = await prisma.taskAssignment.create({
    data: {
      taskId: task1.id,
      assigneeId: elena.id,
      status: 'SUBMITTED',
      acceptedAt: twoDaysAgo,
      expiresAt: inThreeDays,
    },
  });

  await prisma.submission.create({
    data: {
      assignmentId: t1AssignElena.id,
      submitterId: elena.id,
      cycleNumber: 1,
      comment:
        'Revised all 6 modal transitions according to user research notes. Ready for your approval.',
      state: 'PENDING_REVIEW',
    },
  });

  // Task 2: Created by Alex, Marcus submitted RFC for review!
  const task2 = await prisma.task.create({
    data: {
      creatorId: alex.id,
      title: 'PostgreSQL Session & Rate-Limit Architecture',
      description:
        'Benchmark Argon2id session verification and sliding-window auth rate limits across API routes.',
      priority: TaskPriority.URGENT,
      dueDate: inSixHours,
      visibility: TaskVisibility.FULL_PROGRESS,
    },
  });

  const t2AssignMarcus = await prisma.taskAssignment.create({
    data: {
      taskId: task2.id,
      assigneeId: marcus.id,
      status: 'SUBMITTED',
      acceptedAt: twoDaysAgo,
      expiresAt: inThreeDays,
    },
  });

  await prisma.submission.create({
    data: {
      assignmentId: t2AssignMarcus.id,
      submitterId: marcus.id,
      cycleNumber: 1,
      comment:
        'Benchmark testing complete with sub-12ms database readiness latency. Ready for final sign-off.',
      state: 'PENDING_REVIEW',
    },
  });

  // Task 3: Assigned to Alex by Elena (Pending Acceptance — lets user test Accept!)
  const task3 = await prisma.task.create({
    data: {
      creatorId: elena.id,
      title: 'Approve Q4 Design System Color Tokens',
      description:
        'Review light/dark mode contrast ratios across Dashboard, Notifications, and Messages screens.',
      priority: TaskPriority.MEDIUM,
      dueDate: inFourDays,
      visibility: TaskVisibility.FULL_PROGRESS,
    },
  });

  await prisma.taskAssignment.create({
    data: {
      taskId: task3.id,
      assigneeId: alex.id,
      status: 'PENDING_ACCEPTANCE',
      expiresAt: inThreeDays,
    },
  });

  // Task 4: Assigned to Alex by Marcus (In Progress & Overdue — lets user test Submit Work!)
  const task4 = await prisma.task.create({
    data: {
      creatorId: marcus.id,
      title: 'Security Audit Sign-Off & CSRF Review',
      description:
        'Verify HttpOnly session cookie settings, CSRF token rotation, and password-reset revocation.',
      priority: TaskPriority.URGENT,
      dueDate: twoDaysAgo,
      visibility: TaskVisibility.FULL_PROGRESS,
      overdueEventRecorded: true,
    },
  });

  await prisma.taskAssignment.create({
    data: {
      taskId: task4.id,
      assigneeId: alex.id,
      status: 'IN_PROGRESS',
      acceptedAt: twoDaysAgo,
      expiresAt: inThreeDays,
    },
  });

  // Task 5: Multi-assignee task created by Alex (Priya approved, Elena in progress)
  const task5 = await prisma.task.create({
    data: {
      creatorId: alex.id,
      title: 'Mobile Browser Responsive QA Pass',
      description:
        'Verify sidebar drawer, task detail modals, and notification filters on narrow browser viewports.',
      priority: TaskPriority.HIGH,
      dueDate: inFourDays,
      visibility: TaskVisibility.FULL_PROGRESS,
    },
  });

  const t5Priya = await prisma.taskAssignment.create({
    data: {
      taskId: task5.id,
      assigneeId: priya.id,
      status: 'APPROVED',
      acceptedAt: twoDaysAgo,
      expiresAt: inThreeDays,
    },
  });

  const t5PriyaSub = await prisma.submission.create({
    data: {
      assignmentId: t5Priya.id,
      submitterId: priya.id,
      cycleNumber: 1,
      comment: 'Verified Safari and Chrome responsive breakpoints.',
      state: 'REVIEWED',
    },
  });

  await prisma.review.create({
    data: {
      submissionId: t5PriyaSub.id,
      reviewerId: alex.id,
      decision: 'APPROVED',
      feedbackComment: 'Great thorough check, approved!',
    },
  });

  await prisma.taskAssignment.create({
    data: {
      taskId: task5.id,
      assigneeId: elena.id,
      status: 'IN_PROGRESS',
      acceptedAt: twoDaysAgo,
      expiresAt: inThreeDays,
    },
  });

  // Conversation between Alex and Elena
  const conv = await prisma.conversation.create({
    data: {
      participants: {
        create: [{ userId: alex.id }, { userId: elena.id }],
      },
    },
  });

  await prisma.message.createMany({
    data: [
      {
        conversationId: conv.id,
        senderId: elena.id,
        content: 'Hey Alex! I just submitted the Onboarding Flow Redesign v2.4 for your review.',
      },
      {
        conversationId: conv.id,
        senderId: alex.id,
        content: 'Thanks Elena! I see it in my review queue and will check it shortly.',
      },
    ],
  });

  // Initial Notifications for Alex
  await prisma.notification.createMany({
    data: [
      {
        recipientId: alex.id,
        category: NotificationCategory.REVIEW,
        title: 'Work Submitted for Review',
        message: 'Elena Rostova submitted deliverables for "Customer Onboarding Flow Redesign".',
        targetType: 'TASK',
        targetId: task1.id,
      },
      {
        recipientId: alex.id,
        category: NotificationCategory.REVIEW,
        title: 'Work Submitted for Review',
        message: 'Marcus Chen submitted deliverables for "PostgreSQL Session & Rate-Limit Architecture".',
        targetType: 'TASK',
        targetId: task2.id,
      },
      {
        recipientId: alex.id,
        category: NotificationCategory.ASSIGNMENT,
        title: 'New Task Assigned',
        message: 'Elena Rostova assigned you "Approve Q4 Design System Color Tokens". Accept within 3 days.',
        targetType: 'TASK',
        targetId: task3.id,
      },
      {
        recipientId: alex.id,
        category: NotificationCategory.DEADLINE,
        title: 'Task Overdue',
        message: '"Security Audit Sign-Off & CSRF Review" is past its due date.',
        targetType: 'TASK',
        targetId: task4.id,
        isRead: true,
        readAt: now,
      },
    ],
  });

  // Initial Activity Events
  await prisma.activityEvent.createMany({
    data: [
      {
        actorId: alex.id,
        eventType: 'TASK_CREATED',
        targetType: 'TASK',
        targetId: task1.id,
        metadata: { taskTitle: task1.title },
      },
      {
        actorId: elena.id,
        eventType: 'SUBMISSION_CREATED',
        targetType: 'TASK',
        targetId: task1.id,
        metadata: { taskTitle: task1.title },
      },
      {
        actorId: marcus.id,
        eventType: 'SUBMISSION_CREATED',
        targetType: 'TASK',
        targetId: task2.id,
        metadata: { taskTitle: task2.title },
      },
      {
        actorId: alex.id,
        eventType: 'SUBMISSION_APPROVED',
        targetType: 'TASK',
        targetId: task5.id,
        metadata: { taskTitle: task5.title, assigneeId: priya.id },
      },
    ],
  });

  console.log('🎉 Seed complete! Dev accounts password: TaskFlow123!');
}

main()
  .catch((e) => {
    console.error('❌ Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
