import { NotificationCategory } from '@prisma/client';
import { ContactDto, ContactRequestDto, ContactRequestStatus } from '@taskflow/contracts';
import { prisma } from '../../prisma.js';
import { AppError } from '../../errors/AppError.js';
import { canonicalUserPair } from '../../utils/crypto.js';
import { activityService, DbClient } from '../activity/activity.service.js';
import { notificationsService } from '../notifications/notifications.service.js';

export const contactsService = {
  async areAcceptedContacts(db: DbClient, userId1: string, userId2: string): Promise<boolean> {
    if (userId1 === userId2) return true;
    const [userAId, userBId] = canonicalUserPair(userId1, userId2);
    const contact = await db.contact.findUnique({
      where: { userAId_userBId: { userAId, userBId } },
    });
    return contact !== null;
  },

  async hasPendingRequestBetween(db: DbClient, userId1: string, userId2: string): Promise<boolean> {
    if (userId1 === userId2) return false;
    const pending = await db.contactRequest.findFirst({
      where: {
        status: 'PENDING',
        OR: [
          { senderId: userId1, recipientId: userId2 },
          { senderId: userId2, recipientId: userId1 },
        ],
      },
    });
    return pending !== null;
  },

  async listContacts(userId: string): Promise<ContactDto[]> {
    const rows = await prisma.contact.findMany({
      where: {
        OR: [{ userAId: userId }, { userBId: userId }],
      },
      include: {
        userA: { include: { profile: true } },
        userB: { include: { profile: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return rows.map((row) => {
      const other = row.userAId === userId ? row.userB : row.userA;
      return {
        contactId: row.id,
        userId: other.id,
        displayName: other.profile?.displayName || other.email,
        email: other.email,
        bio: other.profile?.bio ?? null,
        connectedAt: row.createdAt.toISOString(),
      };
    });
  },

  async searchDiscoverableUsers(userId: string, query: string) {
    const q = query.trim();
    if (!q) return [];

    const users = await prisma.user.findMany({
      where: {
        id: { not: userId },
        isActive: true,
        emailVerified: true,
        OR: [
          { email: { contains: q, mode: 'insensitive' } },
          { profile: { displayName: { contains: q, mode: 'insensitive' } } },
        ],
      },
      include: { profile: true },
      take: 10,
    });

    const contacts = await prisma.contact.findMany({
      where: { OR: [{ userAId: userId }, { userBId: userId }] },
    });
    const connectedIds = new Set(contacts.map((c) => (c.userAId === userId ? c.userBId : c.userAId)));

    const pendingReqs = await prisma.contactRequest.findMany({
      where: {
        status: 'PENDING',
        OR: [{ senderId: userId }, { recipientId: userId }],
      },
    });
    const pendingIds = new Set(
      pendingReqs.map((r) => (r.senderId === userId ? r.recipientId : r.senderId))
    );

    return users.map((u) => ({
      userId: u.id,
      displayName: u.profile?.displayName || u.email,
      email: u.email,
      relationship: connectedIds.has(u.id)
        ? 'CONNECTED'
        : pendingIds.has(u.id)
        ? 'PENDING'
        : 'NONE',
    }));
  },

  async listRequests(userId: string): Promise<ContactRequestDto[]> {
    const rows = await prisma.contactRequest.findMany({
      where: {
        status: 'PENDING',
        OR: [{ senderId: userId }, { recipientId: userId }],
      },
      include: {
        sender: { include: { profile: true } },
        recipient: { include: { profile: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return rows.map((r) => ({
      id: r.id,
      senderId: r.senderId,
      senderName: r.sender.profile?.displayName || r.sender.email,
      senderEmail: r.sender.email,
      recipientId: r.recipientId,
      recipientName: r.recipient.profile?.displayName || r.recipient.email,
      recipientEmail: r.recipient.email,
      status: r.status as unknown as ContactRequestStatus,
      direction: r.recipientId === userId ? 'INCOMING' : 'OUTGOING',
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
  },

  async sendRequest(senderId: string, recipientEmail: string): Promise<ContactRequestDto> {
    const recipient = await prisma.user.findUnique({
      where: { email: recipientEmail },
      include: { profile: true },
    });

    if (!recipient || !recipient.isActive || !recipient.emailVerified) {
      throw AppError.notFound('No verified user found with that email address');
    }

    if (recipient.id === senderId) {
      throw AppError.badRequest('You cannot send a contact request to yourself');
    }

    const alreadyConnected = await this.areAcceptedContacts(prisma, senderId, recipient.id);
    if (alreadyConnected) {
      throw AppError.conflict('This user is already in your contacts');
    }

    // Check if there is an existing pending request in either direction
    const reversePending = await prisma.contactRequest.findFirst({
      where: {
        senderId: recipient.id,
        recipientId: senderId,
        status: 'PENDING',
      },
    });
    if (reversePending) {
      throw AppError.conflict(
        'This user has already sent you a contact request. You can accept it in your incoming requests.'
      );
    }

    const existingSameDirection = await prisma.contactRequest.findUnique({
      where: {
        senderId_recipientId: {
          senderId,
          recipientId: recipient.id,
        },
      },
    });

    if (existingSameDirection && existingSameDirection.status === 'PENDING') {
      throw AppError.conflict('A contact request to this user is already pending');
    }

    const sender = await prisma.user.findUnique({
      where: { id: senderId },
      include: { profile: true },
    });
    const senderName = sender?.profile?.displayName || sender?.email || 'Someone';

    // Rule 12: After rejection/cancellation, sender can resend immediately
    const saved = await prisma.$transaction(async (tx) => {
      const reqRecord = existingSameDirection
        ? await tx.contactRequest.update({
            where: { id: existingSameDirection.id },
            data: { status: 'PENDING' },
            include: {
              sender: { include: { profile: true } },
              recipient: { include: { profile: true } },
            },
          })
        : await tx.contactRequest.create({
            data: {
              senderId,
              recipientId: recipient.id,
              status: 'PENDING',
            },
            include: {
              sender: { include: { profile: true } },
              recipient: { include: { profile: true } },
            },
          });

      await notificationsService.deliver(tx, {
        recipientId: recipient.id,
        category: NotificationCategory.ASSIGNMENT,
        title: 'New Contact Request',
        message: `${senderName} sent you a contact request.`,
        targetType: 'CONTACT',
        targetId: reqRecord.id,
      });

      await activityService.recordEvent(tx, {
        actorId: senderId,
        eventType: 'CONTACT_REQUEST_SENT',
        targetType: 'CONTACT',
        targetId: reqRecord.id,
        metadata: { recipientName: recipient.profile?.displayName || recipient.email },
      });

      return reqRecord;
    });

    return {
      id: saved.id,
      senderId: saved.senderId,
      senderName: saved.sender.profile?.displayName || saved.sender.email,
      senderEmail: saved.sender.email,
      recipientId: saved.recipientId,
      recipientName: saved.recipient.profile?.displayName || saved.recipient.email,
      recipientEmail: saved.recipient.email,
      status: saved.status as unknown as ContactRequestStatus,
      direction: 'OUTGOING',
      createdAt: saved.createdAt.toISOString(),
      updatedAt: saved.updatedAt.toISOString(),
    };
  },

  async acceptRequest(userId: string, requestId: string) {
    const reqRecord = await prisma.contactRequest.findUnique({
      where: { id: requestId },
      include: {
        sender: { include: { profile: true } },
        recipient: { include: { profile: true } },
      },
    });

    if (!reqRecord || reqRecord.recipientId !== userId) {
      throw AppError.notFound('Contact request not found');
    }

    if (reqRecord.status !== 'PENDING') {
      throw AppError.conflict('This contact request is no longer pending');
    }

    const [userAId, userBId] = canonicalUserPair(reqRecord.senderId, reqRecord.recipientId);
    const recipientName = reqRecord.recipient.profile?.displayName || reqRecord.recipient.email;

    const contact = await prisma.$transaction(async (tx) => {
      const updated = await tx.contactRequest.updateMany({
        where: { id: requestId, status: 'PENDING' },
        data: { status: 'ACCEPTED' },
      });
      if (updated.count !== 1) {
        throw AppError.conflict('Contact request state changed concurrently');
      }

      const createdContact = await tx.contact.upsert({
        where: { userAId_userBId: { userAId, userBId } },
        create: { userAId, userBId },
        update: {},
      });

      await notificationsService.deliver(tx, {
        recipientId: reqRecord.senderId,
        category: NotificationCategory.ASSIGNMENT,
        title: 'Contact Request Accepted',
        message: `${recipientName} accepted your contact request. You can now collaborate and message.`,
        targetType: 'CONTACT',
        targetId: createdContact.id,
      });

      await activityService.recordEvent(tx, {
        actorId: userId,
        eventType: 'CONTACT_REQUEST_ACCEPTED',
        targetType: 'CONTACT',
        targetId: createdContact.id,
        metadata: { senderName: reqRecord.sender.profile?.displayName || reqRecord.sender.email },
      });

      return createdContact;
    });

    return contact;
  },

  async rejectRequest(userId: string, requestId: string) {
    const reqRecord = await prisma.contactRequest.findUnique({ where: { id: requestId } });
    if (!reqRecord || reqRecord.recipientId !== userId) {
      throw AppError.notFound('Contact request not found');
    }
    if (reqRecord.status !== 'PENDING') {
      throw AppError.conflict('This contact request is no longer pending');
    }

    await prisma.contactRequest.update({
      where: { id: requestId },
      data: { status: 'REJECTED' },
    });
  },

  async cancelRequest(userId: string, requestId: string) {
    const reqRecord = await prisma.contactRequest.findUnique({ where: { id: requestId } });
    if (!reqRecord || reqRecord.senderId !== userId) {
      throw AppError.notFound('Outgoing contact request not found');
    }
    if (reqRecord.status !== 'PENDING') {
      throw AppError.conflict('This contact request is no longer pending');
    }

    await prisma.contactRequest.update({
      where: { id: requestId },
      data: { status: 'CANCELLED' },
    });
  },

  async removeContact(userId: string, contactId: string) {
    const contact = await prisma.contact.findUnique({ where: { id: contactId } });
    if (!contact || (contact.userAId !== userId && contact.userBId !== userId)) {
      throw AppError.notFound('Contact not found');
    }

    const otherUserId = contact.userAId === userId ? contact.userBId : contact.userAId;

    await prisma.$transaction(async (tx) => {
      await tx.contact.delete({ where: { id: contact.id } });

      // Reset any old ACCEPTED request record so they can cleanly resend in future if desired
      await tx.contactRequest.updateMany({
        where: {
          status: 'ACCEPTED',
          OR: [
            { senderId: userId, recipientId: otherUserId },
            { senderId: otherUserId, recipientId: userId },
          ],
        },
        data: { status: 'CANCELLED' },
      });

      await activityService.recordEvent(tx, {
        actorId: userId,
        eventType: 'CONTACT_REMOVED',
        targetType: 'CONTACT',
        targetId: contact.id,
        metadata: { otherUserId },
      });
    });
  },
};
