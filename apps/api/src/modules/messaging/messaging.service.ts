import { ConversationDto, CreateConversationInput, MessageDto, SendMessageInput } from '@taskflow/contracts';
import { prisma } from '../../prisma.js';
import { AppError } from '../../errors/AppError.js';
import { contactsService } from '../contacts/contacts.service.js';

export const messagingService = {
  async listConversations(userId: string): Promise<ConversationDto[]> {
    const conversations = await prisma.conversation.findMany({
      where: {
        participants: {
          some: { userId },
        },
      },
      include: {
        participants: {
          include: {
            user: {
              include: { profile: true },
            },
          },
        },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: {
            sender: { include: { profile: true } },
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    const results: ConversationDto[] = [];

    for (const conv of conversations) {
      const other = conv.participants.find((p) => p.userId !== userId);
      const otherUser = other?.user;
      const canSendMessages = otherUser
        ? await contactsService.areAcceptedContacts(prisma, userId, otherUser.id)
        : false;

      const lastMsg = conv.messages[0] || null;
      results.push({
        id: conv.id,
        title: conv.title,
        otherParticipant: {
          userId: otherUser?.id || userId,
          displayName: otherUser?.profile?.displayName || otherUser?.email || 'Direct Message',
          email: otherUser?.email || '',
        },
        canSendMessages,
        lastMessage: lastMsg
          ? {
              id: lastMsg.id,
              conversationId: conv.id,
              senderId: lastMsg.senderId,
              senderName: lastMsg.sender.profile?.displayName || lastMsg.sender.email,
              content: lastMsg.content,
              createdAt: lastMsg.createdAt.toISOString(),
            }
          : null,
        updatedAt: conv.updatedAt.toISOString(),
      });
    }

    return results;
  },

  async createOrGetConversation(userId: string, input: CreateConversationInput): Promise<ConversationDto> {
    if (input.participantUserId === userId) {
      throw AppError.badRequest('Cannot create a conversation with yourself');
    }

    // Rule 11 & 13: Only accepted contacts can initiate a conversation
    const areContacts = await contactsService.areAcceptedContacts(prisma, userId, input.participantUserId);
    if (!areContacts) {
      throw AppError.forbidden('You can only start conversations with accepted contacts.');
    }

    // Check if 1-to-1 conversation already exists between these two users
    const existingList = await prisma.conversation.findMany({
      where: {
        AND: [
          { participants: { some: { userId } } },
          { participants: { some: { userId: input.participantUserId } } },
        ],
      },
      include: {
        participants: {
          include: { user: { include: { profile: true } } },
        },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { sender: { include: { profile: true } } },
        },
      },
    });

    const exactOneToOne = existingList.find((c) => c.participants.length === 2);

    const conv =
      exactOneToOne ||
      (await prisma.conversation.create({
        data: {
          title: input.title || null,
          participants: {
            create: [{ userId }, { userId: input.participantUserId }],
          },
        },
        include: {
          participants: {
            include: { user: { include: { profile: true } } },
          },
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            include: { sender: { include: { profile: true } } },
          },
        },
      }));

    const other = conv.participants.find((p) => p.userId !== userId);
    const lastMsg = conv.messages[0] || null;

    return {
      id: conv.id,
      title: conv.title,
      otherParticipant: {
        userId: other?.user.id || input.participantUserId,
        displayName: other?.user.profile?.displayName || other?.user.email || 'Contact',
        email: other?.user.email || '',
      },
      canSendMessages: true,
      lastMessage: lastMsg
        ? {
            id: lastMsg.id,
            conversationId: conv.id,
            senderId: lastMsg.senderId,
            senderName: lastMsg.sender.profile?.displayName || lastMsg.sender.email,
            content: lastMsg.content,
            createdAt: lastMsg.createdAt.toISOString(),
          }
        : null,
      updatedAt: conv.updatedAt.toISOString(),
    };
  },

  async listMessages(userId: string, conversationId: string): Promise<MessageDto[]> {
    const membership = await prisma.conversationParticipant.findUnique({
      where: {
        conversationId_userId: { conversationId, userId },
      },
    });

    if (!membership) {
      throw AppError.notFound('Conversation not found');
    }

    const messages = await prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
      include: {
        sender: { include: { profile: true } },
      },
      take: 200,
    });

    return messages.map((m) => ({
      id: m.id,
      conversationId: m.conversationId,
      senderId: m.senderId,
      senderName: m.sender.profile?.displayName || m.sender.email,
      content: m.content,
      createdAt: m.createdAt.toISOString(),
    }));
  },

  async sendMessage(userId: string, conversationId: string, input: SendMessageInput): Promise<MessageDto> {
    const participants = await prisma.conversationParticipant.findMany({
      where: { conversationId },
    });

    const isMember = participants.some((p) => p.userId === userId);
    if (!isMember) {
      throw AppError.notFound('Conversation not found');
    }

    const others = participants.filter((p) => p.userId !== userId);
    for (const other of others) {
      const stillContacts = await contactsService.areAcceptedContacts(prisma, userId, other.userId);
      if (!stillContacts) {
        throw AppError.forbidden(
          'Messaging is disabled because you are no longer accepted contacts. Historical messages remain preserved.'
        );
      }
    }

    const msg = await prisma.$transaction(async (tx) => {
      const created = await tx.message.create({
        data: {
          conversationId,
          senderId: userId,
          content: input.content,
        },
        include: {
          sender: { include: { profile: true } },
        },
      });

      await tx.conversation.update({
        where: { id: conversationId },
        data: { updatedAt: new Date() },
      });

      return created;
    });

    return {
      id: msg.id,
      conversationId: msg.conversationId,
      senderId: msg.senderId,
      senderName: msg.sender.profile?.displayName || msg.sender.email,
      content: msg.content,
      createdAt: msg.createdAt.toISOString(),
    };
  },
};
