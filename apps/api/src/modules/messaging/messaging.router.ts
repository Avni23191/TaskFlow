import { Router, Request, Response } from 'express';
import { CreateConversationSchema, SendMessageSchema } from '@taskflow/contracts';
import { requireAuth } from '../../middleware/auth.js';
import { createRateLimiter } from '../../middleware/rateLimit.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { messagingService } from './messaging.service.js';

const messageLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 60,
  keyPrefix: 'messages',
});

export const conversationsRouter = Router();

conversationsRouter.use(requireAuth);

// GET /api/v1/conversations
conversationsRouter.get(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const items = await messagingService.listConversations(req.user!.id);
    res.status(200).json({ success: true, data: items });
  })
);

// POST /api/v1/conversations
conversationsRouter.post(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const input = CreateConversationSchema.parse(req.body);
    const conv = await messagingService.createOrGetConversation(req.user!.id, input);
    res.status(201).json({ success: true, data: conv });
  })
);

// GET /api/v1/conversations/:conversationId/messages
conversationsRouter.get(
  '/:conversationId/messages',
  asyncHandler(async (req: Request, res: Response) => {
    const items = await messagingService.listMessages(req.user!.id, req.params.conversationId);
    res.status(200).json({ success: true, data: items });
  })
);

// POST /api/v1/conversations/:conversationId/messages
conversationsRouter.post(
  '/:conversationId/messages',
  messageLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const input = SendMessageSchema.parse(req.body);
    const created = await messagingService.sendMessage(req.user!.id, req.params.conversationId, input);
    res.status(201).json({ success: true, data: created });
  })
);
