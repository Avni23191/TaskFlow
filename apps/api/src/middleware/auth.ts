import { Request, Response, NextFunction } from 'express';
import { prisma } from '../prisma.js';
import { env } from '../config/env.js';
import { hashToken, verifyCsrfToken } from '../utils/crypto.js';
import { AppError } from '../errors/AppError.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      sessionId?: string;
    }
  }
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  try {
    const rawCookie: string | undefined = req.cookies?.[env.SESSION_COOKIE_NAME];
    if (!rawCookie) {
      throw AppError.unauthorized('Please sign in to continue');
    }

    const tokenHash = hashToken(rawCookie);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            profile: true,
          },
        },
      },
    });

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt <= new Date() ||
      !session.user.isActive
    ) {
      throw AppError.unauthorized('Your session has expired. Please sign in again.');
    }

    if (!session.user.emailVerified) {
      throw AppError.forbidden('Email verification is required before using your account.');
    }

    // CSRF verification on all cookie-authenticated state-changing requests
    if (!SAFE_METHODS.has(req.method)) {
      const csrfHeader = req.headers['x-csrf-token'] as string | undefined;
      if (!verifyCsrfToken(session.id, csrfHeader)) {
        throw AppError.forbidden('Invalid or missing CSRF security token. Please refresh the page.');
      }
    }

    req.sessionId = session.id;
    req.user = {
      id: session.user.id,
      email: session.user.email,
      displayName: session.user.profile?.displayName || session.user.email,
      emailVerified: session.user.emailVerified,
    };

    next();
  } catch (err) {
    next(err);
  }
}
