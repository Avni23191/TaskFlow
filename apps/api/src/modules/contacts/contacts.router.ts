import { Router, Request, Response } from 'express';
import { SendContactRequestSchema } from '@taskflow/contracts';
import { requireAuth } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { contactsService } from './contacts.service.js';

export const contactsRouter = Router();
export const contactRequestsRouter = Router();

contactsRouter.use(requireAuth);
contactRequestsRouter.use(requireAuth);

// GET /api/v1/contacts
contactsRouter.get(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const items = await contactsService.listContacts(req.user!.id);
    res.status(200).json({ success: true, data: items });
  })
);

// GET /api/v1/contacts/search?q=...
contactsRouter.get(
  '/search',
  asyncHandler(async (req: Request, res: Response) => {
    const q = (req.query.q as string) || '';
    const items = await contactsService.searchDiscoverableUsers(req.user!.id, q);
    res.status(200).json({ success: true, data: items });
  })
);

// DELETE /api/v1/contacts/:contactId
contactsRouter.delete(
  '/:contactId',
  asyncHandler(async (req: Request, res: Response) => {
    await contactsService.removeContact(req.user!.id, req.params.contactId);
    res.status(200).json({
      success: true,
      data: {
        message: 'Contact removed. Existing task assignments and message history remain preserved.',
      },
    });
  })
);

// GET /api/v1/contact-requests
contactRequestsRouter.get(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const items = await contactsService.listRequests(req.user!.id);
    res.status(200).json({ success: true, data: items });
  })
);

// POST /api/v1/contact-requests
contactRequestsRouter.post(
  '/',
  asyncHandler(async (req: Request, res: Response) => {
    const input = SendContactRequestSchema.parse(req.body);
    const created = await contactsService.sendRequest(req.user!.id, input.email);
    res.status(201).json({ success: true, data: created });
  })
);

// POST /api/v1/contact-requests/:requestId/accept
contactRequestsRouter.post(
  '/:requestId/accept',
  asyncHandler(async (req: Request, res: Response) => {
    await contactsService.acceptRequest(req.user!.id, req.params.requestId);
    res.status(200).json({ success: true, data: { accepted: true } });
  })
);

// POST /api/v1/contact-requests/:requestId/reject
contactRequestsRouter.post(
  '/:requestId/reject',
  asyncHandler(async (req: Request, res: Response) => {
    await contactsService.rejectRequest(req.user!.id, req.params.requestId);
    res.status(200).json({ success: true, data: { rejected: true } });
  })
);

// POST /api/v1/contact-requests/:requestId/cancel
contactRequestsRouter.post(
  '/:requestId/cancel',
  asyncHandler(async (req: Request, res: Response) => {
    await contactsService.cancelRequest(req.user!.id, req.params.requestId);
    res.status(200).json({ success: true, data: { cancelled: true } });
  })
);
