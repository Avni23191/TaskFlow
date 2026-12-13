import { Router, Request, Response } from 'express';
import { NotificationCategory } from '@prisma/client';
import { BulkNotificationActionSchema, UpdateNotificationPreferenceSchema } from '@taskflow/contracts';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { notificationsService } from './notifications.service.js';

export const notificationsRouter = Router();
export const notificationPrefsRouter = Router();

notificationsRouter.use(requireAuth);
notificationPrefsRouter.use(requireAuth);

// GET /api/v1/notifications
notificationsRouter.get(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const result = await notificationsService.list(req.user!.id, {
      view: req.query.view as string | undefined,
      q: req.query.q as string | undefined,
      category: req.query.category as string | undefined,
      readStatus: req.query.readStatus as string | undefined,
      sort: req.query.sort as string | undefined,
      page: Number(req.query.page) || 1,
      pageSize: Number(req.query.pageSize) || 15,
    });
    res.status(200).json({ success: true, data: result.items, meta: result.meta });
  })
);

// GET /api/v1/notifications/unread-count
notificationsRouter.get(
  '/unread-count',
  asyncHandler(async (req: Request, res: Response) => {
    const count = await notificationsService.getUnreadCount(req.user!.id);
    res.status(200).json({ success: true, data: { count } });
  })
);

// POST /api/v1/notifications/mark-all-read
notificationsRouter.post(
  '/mark-all-read',
  asyncHandler(async (req: Request, res: Response) => {
    const body = z.object({ ids: z.array(z.string().uuid()).optional() }).parse(req.body || {});
    await notificationsService.markAllRead(req.user!.id, body.ids);
    res.status(200).json({ success: true, data: { message: 'Marked as read' } });
  })
);

// POST /api/v1/notifications/clear-all
notificationsRouter.post(
  '/clear-all',
  asyncHandler(async (req: Request, res: Response) => {
    await notificationsService.clearAllCurrent(req.user!.id);
    res.status(200).json({ success: true, data: { message: 'Current notifications cleared' } });
  })
);

// POST /api/v1/notifications/restore-all-deleted
notificationsRouter.post(
  '/restore-all-deleted',
  asyncHandler(async (req: Request, res: Response) => {
    await notificationsService.restoreAllDeleted(req.user!.id);
    res.status(200).json({ success: true, data: { message: 'All deleted notifications restored' } });
  })
);

// DELETE /api/v1/notifications/permanent-all-deleted
notificationsRouter.delete(
  '/permanent-all-deleted',
  asyncHandler(async (req: Request, res: Response) => {
    await notificationsService.permanentDeleteAllDeleted(req.user!.id);
    res.status(200).json({ success: true, data: { message: 'Recently Deleted emptied' } });
  })
);

// POST /api/v1/notifications/bulk-actions
notificationsRouter.post(
  '/bulk-actions',
  asyncHandler(async (req: Request, res: Response) => {
    const input = BulkNotificationActionSchema.parse(req.body);
    await notificationsService.bulkAction(req.user!.id, input);
    res.status(200).json({ success: true, data: { ok: true } });
  })
);

// POST /api/v1/notifications/:notificationId/read
notificationsRouter.post(
  '/:notificationId/read',
  asyncHandler(async (req: Request, res: Response) => {
    const item = await notificationsService.markRead(req.user!.id, req.params.notificationId);
    res.status(200).json({ success: true, data: item });
  })
);

// POST /api/v1/notifications/:notificationId/unread
notificationsRouter.post(
  '/:notificationId/unread',
  asyncHandler(async (req: Request, res: Response) => {
    const item = await notificationsService.markUnread(req.user!.id, req.params.notificationId);
    res.status(200).json({ success: true, data: item });
  })
);

// POST /api/v1/notifications/:notificationId/archive
notificationsRouter.post(
  '/:notificationId/archive',
  asyncHandler(async (req: Request, res: Response) => {
    const item = await notificationsService.archive(req.user!.id, req.params.notificationId);
    res.status(200).json({ success: true, data: item });
  })
);

// POST /api/v1/notifications/:notificationId/restore
notificationsRouter.post(
  '/:notificationId/restore',
  asyncHandler(async (req: Request, res: Response) => {
    const item = await notificationsService.restore(req.user!.id, req.params.notificationId);
    res.status(200).json({ success: true, data: item });
  })
);

// POST /api/v1/notifications/:notificationId/pin
notificationsRouter.post(
  '/:notificationId/pin',
  asyncHandler(async (req: Request, res: Response) => {
    const item = await notificationsService.togglePin(req.user!.id, req.params.notificationId);
    res.status(200).json({ success: true, data: item });
  })
);

// DELETE /api/v1/notifications/:notificationId
notificationsRouter.delete(
  '/:notificationId',
  asyncHandler(async (req: Request, res: Response) => {
    const item = await notificationsService.softDelete(req.user!.id, req.params.notificationId);
    res.status(200).json({ success: true, data: item });
  })
);

// DELETE /api/v1/notifications/:notificationId/permanent
notificationsRouter.delete(
  '/:notificationId/permanent',
  asyncHandler(async (req: Request, res: Response) => {
    await notificationsService.permanentDelete(req.user!.id, req.params.notificationId);
    res.status(200).json({ success: true, data: { deleted: true } });
  })
);

// GET /api/v1/notification-preferences
notificationPrefsRouter.get(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const prefs = await notificationsService.getPreferences(req.user!.id);
    res.status(200).json({ success: true, data: prefs });
  })
);

// PATCH /api/v1/notification-preferences
notificationPrefsRouter.patch(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const input = UpdateNotificationPreferenceSchema.parse(req.body);
    const pref = await notificationsService.updatePreference(
      req.user!.id,
      input.category as unknown as NotificationCategory,
      input.enabled
    );
    res.status(200).json({ success: true, data: pref });
  })
);
