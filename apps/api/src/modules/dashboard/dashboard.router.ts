import { Router, Request, Response } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { dashboardService } from './dashboard.service.js';

export const dashboardRouter = Router();

dashboardRouter.use(requireAuth);

// GET /api/v1/dashboard/summary
dashboardRouter.get(
  '/summary',
  asyncHandler(async (req: Request, res: Response) => {
    const summary = await dashboardService.getSummary(req.user!.id);
    res.status(200).json({ success: true, data: summary });
  })
);
