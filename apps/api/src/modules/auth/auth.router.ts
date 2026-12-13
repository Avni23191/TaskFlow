import { Router, Request, Response } from 'express';
import {
  RegisterSchema,
  LoginSchema,
  VerifyEmailSchema,
  ResendVerificationSchema,
  PasswordResetRequestSchema,
  PasswordResetConfirmSchema,
  UpdateProfileSchema,
  UpdatePreferencesSchema,
} from '@taskflow/contracts';
import { authService } from './auth.service.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { requireAuth } from '../../middleware/auth.js';
import { createRateLimiter } from '../../middleware/rateLimit.js';
import { env } from '../../config/env.js';

const authLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 25,
  keyPrefix: 'auth',
});

function setAuthCookies(res: Response, rawSessionToken: string, csrfToken: string, expiresAt: Date) {
  res.cookie(env.SESSION_COOKIE_NAME, rawSessionToken, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    expires: expiresAt,
    path: '/',
  });

  res.cookie('taskflow_csrf', csrfToken, {
    httpOnly: false, // Readable by frontend JS to send in X-CSRF-Token header
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    expires: expiresAt,
    path: '/',
  });
}

function clearAuthCookies(res: Response) {
  res.clearCookie(env.SESSION_COOKIE_NAME, { path: '/' });
  res.clearCookie('taskflow_csrf', { path: '/' });
}

export const accountRouter = Router();
export const sessionsRouter = Router();

// POST /api/v1/account/register
accountRouter.post(
  '/register',
  authLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const input = RegisterSchema.parse(req.body);
    const result = await authService.register(input);
    res.status(201).json({ success: true, data: result });
  })
);

// POST /api/v1/account/verify-email
accountRouter.post(
  '/verify-email',
  authLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const input = VerifyEmailSchema.parse(req.body);
    const result = await authService.verifyEmail(input);
    res.status(200).json({ success: true, data: result });
  })
);

// POST /api/v1/account/email-verification/resend
accountRouter.post(
  '/email-verification/resend',
  authLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const input = ResendVerificationSchema.parse(req.body);
    const result = await authService.resendVerification(input);
    res.status(200).json({ success: true, data: result });
  })
);

// POST /api/v1/account/password-reset
accountRouter.post(
  '/password-reset',
  authLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const input = PasswordResetRequestSchema.parse(req.body);
    const result = await authService.requestPasswordReset(input);
    res.status(200).json({ success: true, data: result });
  })
);

// POST /api/v1/account/password-reset/confirm
accountRouter.post(
  '/password-reset/confirm',
  authLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const input = PasswordResetConfirmSchema.parse(req.body);
    const result = await authService.confirmPasswordReset(input);
    clearAuthCookies(res);
    res.status(200).json({ success: true, data: result });
  })
);

// GET /api/v1/account/me
accountRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.getMe(req.user!.id, req.sessionId!);
    res.cookie('taskflow_csrf', result.csrfToken, {
      httpOnly: false,
      secure: env.COOKIE_SECURE,
      sameSite: 'lax',
      path: '/',
    });
    res.status(200).json({ success: true, data: result.user });
  })
);

// PATCH /api/v1/account/me
accountRouter.patch(
  '/me',
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    const input = UpdateProfileSchema.parse(req.body);
    const user = await authService.updateMe(req.user!.id, input);
    res.status(200).json({ success: true, data: user });
  })
);

// DELETE /api/v1/account/me
accountRouter.delete(
  '/me',
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    const result = await authService.deleteAccount(req.user!.id);
    clearAuthCookies(res);
    res.status(200).json({ success: true, data: result });
  })
);

// GET /api/v1/account/preferences
accountRouter.get(
  '/preferences',
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    const prefs = await authService.getPreferences(req.user!.id);
    res.status(200).json({ success: true, data: prefs });
  })
);

// PATCH /api/v1/account/preferences
accountRouter.patch(
  '/preferences',
  requireAuth,
  asyncHandler(async (req: Request, res: Response) => {
    const input = UpdatePreferencesSchema.parse(req.body);
    const prefs = await authService.updatePreferences(req.user!.id, input);
    res.status(200).json({ success: true, data: prefs });
  })
);

// POST /api/v1/sessions (Login)
sessionsRouter.post(
  '/',
  authLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const input = LoginSchema.parse(req.body);
    const result = await authService.login(input, {
      existingCookie: req.cookies?.[env.SESSION_COOKIE_NAME],
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });

    setAuthCookies(res, result.rawSessionToken, result.csrfToken, result.expiresAt);
    res.status(200).json({ success: true, data: result.user });
  })
);

// DELETE /api/v1/sessions/current (Logout)
sessionsRouter.delete(
  '/current',
  asyncHandler(async (req: Request, res: Response) => {
    await authService.logout(req.cookies?.[env.SESSION_COOKIE_NAME]);
    clearAuthCookies(res);
    res.status(200).json({ success: true, data: { message: 'Signed out successfully' } });
  })
);
