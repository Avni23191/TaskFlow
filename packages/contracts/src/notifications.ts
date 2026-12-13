import { z } from 'zod';
import { NotificationCategory } from './enums.js';

export const BulkNotificationActionSchema = z.object({
  action: z.enum(['ARCHIVE', 'UNARCHIVE', 'DELETE', 'RESTORE', 'PERMANENT_DELETE', 'MARK_READ']),
  notificationIds: z.array(z.string().uuid()).min(1, 'Select at least one notification'),
});

export type BulkNotificationActionInput = z.infer<typeof BulkNotificationActionSchema>;

export const UpdateNotificationPreferenceSchema = z.object({
  category: z.nativeEnum(NotificationCategory),
  enabled: z.boolean(),
});

export type UpdateNotificationPreferenceInput = z.infer<typeof UpdateNotificationPreferenceSchema>;

export interface NotificationDto {
  id: string;
  category: NotificationCategory;
  title: string;
  message: string;
  targetType: string | null;
  targetId: string | null;
  isRead: boolean;
  readAt: string | null;
  isArchived: boolean;
  archivedAt: string | null;
  isPinned: boolean;
  pinnedAt: string | null;
  deletedAt: string | null;
  recoveryExpiresAt: string | null;
  createdAt: string;
}

export interface NotificationPreferenceDto {
  category: NotificationCategory;
  enabled: boolean;
}
