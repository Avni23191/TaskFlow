import { Router, Request, Response } from 'express';
import {
  ReassignUserSchema,
  SubmitWorkSchema,
  UpdateAssignmentProgressSchema,
} from '@taskflow/contracts';
import { requireAuth } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { tasksService } from './tasks.service.js';
import { submissionsService } from '../submissions/submissions.service.js';

export const assignmentsRouter = Router();

assignmentsRouter.use(requireAuth);

// POST /api/v1/assignments/:assignmentId/accept
assignmentsRouter.post(
  '/:assignmentId/accept',
  asyncHandler(async (req: Request, res: Response) => {
    const result = await tasksService.acceptAssignment(req.user!.id, req.params.assignmentId);
    res.status(200).json({ success: true, data: result });
  })
);

// PATCH /api/v1/assignments/:assignmentId/progress
assignmentsRouter.patch(
  '/:assignmentId/progress',
  asyncHandler(async (req: Request, res: Response) => {
    const input = UpdateAssignmentProgressSchema.parse(req.body);
    const result = await tasksService.updateProgress(req.user!.id, req.params.assignmentId, input.status);
    res.status(200).json({ success: true, data: result });
  })
);

// DELETE /api/v1/assignments/:assignmentId (Creator unassigns assignee)
assignmentsRouter.delete(
  '/:assignmentId',
  asyncHandler(async (req: Request, res: Response) => {
    await tasksService.removeAssignment(req.user!.id, req.params.assignmentId);
    res.status(200).json({ success: true, data: { removed: true } });
  })
);

// POST /api/v1/assignments/:assignmentId/reassign
assignmentsRouter.post(
  '/:assignmentId/reassign',
  asyncHandler(async (req: Request, res: Response) => {
    const input = ReassignUserSchema.parse(req.body);
    const task = await tasksService.reassign(req.user!.id, req.params.assignmentId, input.newAssigneeUserId);
    res.status(200).json({ success: true, data: task });
  })
);

// POST /api/v1/assignments/:assignmentId/submissions
assignmentsRouter.post(
  '/:assignmentId/submissions',
  asyncHandler(async (req: Request, res: Response) => {
    const input = SubmitWorkSchema.parse(req.body);
    const submission = await submissionsService.submitWork(req.user!.id, req.params.assignmentId, input);
    res.status(201).json({ success: true, data: submission });
  })
);
