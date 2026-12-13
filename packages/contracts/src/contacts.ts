import { z } from 'zod';
import { ContactRequestStatus } from './enums.js';

export const SendContactRequestSchema = z.object({
  email: z.string().email('Please enter a valid email address').trim().toLowerCase(),
});

export type SendContactRequestInput = z.infer<typeof SendContactRequestSchema>;

export const CreateConversationSchema = z.object({
  participantUserId: z.string().uuid('Valid contact user ID is required'),
  title: z.string().max(120).trim().optional(),
});

export type CreateConversationInput = z.infer<typeof CreateConversationSchema>;

export const SendMessageSchema = z.object({
  content: z.string().min(1, 'Message cannot be empty').max(4000, 'Message cannot exceed 4000 characters').trim(),
});

export type SendMessageInput = z.infer<typeof SendMessageSchema>;

export interface ContactDto {
  contactId: string;
  userId: string;
  displayName: string;
  email: string;
  bio: string | null;
  connectedAt: string;
}

export interface ContactRequestDto {
  id: string;
  senderId: string;
  senderName: string;
  senderEmail: string;
  recipientId: string;
  recipientName: string;
  recipientEmail: string;
  status: ContactRequestStatus;
  direction: 'INCOMING' | 'OUTGOING';
  createdAt: string;
  updatedAt: string;
}

export interface MessageDto {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  content: string;
  createdAt: string;
}

export interface ConversationDto {
  id: string;
  title: string | null;
  otherParticipant: {
    userId: string;
    displayName: string;
    email: string;
  };
  canSendMessages: boolean; // False if contact was removed (Phase 0 Rule 4, 22)
  lastMessage: MessageDto | null;
  updatedAt: string;
}
