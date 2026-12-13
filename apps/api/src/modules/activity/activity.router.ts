import { Router, Request, Response } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { activityService } from './activity.service.js';

export const activityRouter = Router();

activityRouter.use(requireAuth);

// GET /api/v1/activity
activityRouter.get(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const page = Number(req.query.page) || 1;
    const pageSize = Number(req.query.pageSize) || 25;
    const result = await activityService.listForUser(req.user!.id, { page, pageSize });
    res.status(200).json({ success: true, data: result.items, meta: result.meta });
  })
);
