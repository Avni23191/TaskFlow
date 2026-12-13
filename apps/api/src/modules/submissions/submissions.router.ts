import { Router, Request, Response } from 'express';
import { ReviewSubmissionSchema } from '@taskflow/contracts';
import { requireAuth } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { submissionsService } from './submissions.service.js';

export const submissionsRouter = Router();

submissionsRouter.use(requireAuth);

// GET /api/v1/submissions/overview
submissionsRouter.get(
  '/overview',
  asyncHandler(async (req: Request, res: Response) => {
    const overview = await submissionsService.listAllReviewsOverview(req.user!.id);
    res.status(200).json({ success: true, data: overview });
  })
);

// POST /api/v1/submissions/:submissionId/withdraw
submissionsRouter.post(
  '/:submissionId/withdraw',
  asyncHandler(async (req: Request, res: Response) => {
    const result = await submissionsService.withdrawSubmission(req.user!.id, req.params.submissionId);
    res.status(200).json({ success: true, data: result });
  })
);

// POST /api/v1/submissions/:submissionId/reviews
submissionsRouter.post(
  '/:submissionId/reviews',
  asyncHandler(async (req: Request, res: Response) => {
    const input = ReviewSubmissionSchema.parse(req.body);
    const review = await submissionsService.reviewSubmission(
      req.user!.id,
      req.params.submissionId,
      input
    );
    res.status(201).json({ success: true, data: review });
  })
);
