import { Router, Request, Response } from 'express';
import {
  AssignUsersSchema,
  CreateTaskCommentSchema,
  CreateTaskSchema,
  RestoreTaskSchema,
  UpdateTaskSchema,
} from '@taskflow/contracts';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { tasksService } from './tasks.service.js';
import { notificationsService } from '../notifications/notifications.service.js';
import { activityService } from '../activity/activity.service.js';

export const tasksRouter = Router();

tasksRouter.use(requireAuth);

// GET /api/v1/tasks?scope=all|assigned|created|deleted&q=...&priority=...
tasksRouter.get(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const items = await tasksService.listTasks(req.user!.id, {
      scope: req.query.scope as string | undefined,
      q: req.query.q as string | undefined,
      priority: req.query.priority as string | undefined,
    });
    res.status(200).json({ success: true, data: items });
  })
);

// POST /api/v1/tasks
tasksRouter.post(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const input = CreateTaskSchema.parse(req.body);
    const created = await tasksService.createTask(req.user!.id, input);
    res.status(201).json({ success: true, data: created });
  })
);

// GET /api/v1/tasks/:taskId
tasksRouter.get(
  '/:taskId',
  asyncHandler(async (req: Request, res: Response) => {
    const task = await tasksService.getTaskDetail(req.user!.id, req.params.taskId);
    res.status(200).json({ success: true, data: task });
  })
);

// PATCH /api/v1/tasks/:taskId
tasksRouter.patch(
  '/:taskId',
  asyncHandler(async (req: Request, res: Response) => {
    const input = UpdateTaskSchema.parse(req.body);
    const updated = await tasksService.updateTask(req.user!.id, req.params.taskId, input);
    res.status(200).json({ success: true, data: updated });
  })
);

// DELETE /api/v1/tasks/:taskId (Soft delete with 7-day recovery)
tasksRouter.delete(
  '/:taskId',
  asyncHandler(async (req: Request, res: Response) => {
    const result = await tasksService.deleteTask(req.user!.id, req.params.taskId);
    res.status(200).json({ success: true, data: result });
  })
);

// POST /api/v1/tasks/:taskId/restore
tasksRouter.post(
  '/:taskId/restore',
  asyncHandler(async (req: Request, res: Response) => {
    const input = RestoreTaskSchema.parse(req.body || {});
    const restored = await tasksService.restoreTask(req.user!.id, req.params.taskId, input);
    res.status(200).json({ success: true, data: restored });
  })
);

// POST /api/v1/tasks/:taskId/reopen
tasksRouter.post(
  '/:taskId/reopen',
  asyncHandler(async (req: Request, res: Response) => {
    const reopened = await tasksService.reopenTask(req.user!.id, req.params.taskId);
    res.status(200).json({ success: true, data: reopened });
  })
);

// POST /api/v1/tasks/:taskId/assignments
tasksRouter.post(
  '/:taskId/assignments',
  asyncHandler(async (req: Request, res: Response) => {
    const input = AssignUsersSchema.parse(req.body);
    const updated = await tasksService.addAssignees(req.user!.id, req.params.taskId, input.assigneeUserIds);
    res.status(201).json({ success: true, data: updated });
  })
);

// POST /api/v1/tasks/:taskId/comments
tasksRouter.post(
  '/:taskId/comments',
  asyncHandler(async (req: Request, res: Response) => {
    const input = CreateTaskCommentSchema.parse(req.body);
    const comment = await tasksService.createComment(req.user!.id, req.params.taskId, input.content);
    res.status(201).json({ success: true, data: comment });
  })
);

// PUT /api/v1/tasks/:taskId/notification-mute
tasksRouter.put(
  '/:taskId/notification-mute',
  asyncHandler(async (req: Request, res: Response) => {
    const body = z.object({ muted: z.boolean() }).parse(req.body);
    const result = await notificationsService.setTaskMute(req.user!.id, req.params.taskId, body.muted);
    res.status(200).json({ success: true, data: result });
  })
);

// GET /api/v1/tasks/:taskId/activity
tasksRouter.get(
  '/:taskId/activity',
  asyncHandler(async (req: Request, res: Response) => {
    const result = await activityService.listForUser(req.user!.id, {
      taskId: req.params.taskId,
      page: Number(req.query.page) || 1,
      pageSize: Number(req.query.pageSize) || 25,
    });
    res.status(200).json({ success: true, data: result.items, meta: result.meta });
  })
);
