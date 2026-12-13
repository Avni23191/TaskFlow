import { Prisma, NotificationCategory } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';
import {
  RegisterInput,
  LoginInput,
  VerifyEmailInput,
  ResendVerificationInput,
  PasswordResetRequestInput,
  PasswordResetConfirmInput,
  UpdateProfileInput,
  UpdatePreferencesInput,
  UserDto,
} from '@taskflow/contracts';
import { prisma } from '../../prisma.js';
import { env } from '../../config/env.js';
import { AppError } from '../../errors/AppError.js';
import { mailService } from '../mail/mail.service.js';
import {
  hashPassword,
  verifyPassword,
  generateOpaqueToken,
  generateOtpCode,
  hashToken,
  hashOtp,
  constantTimeEqualHex,
  computeCsrfToken,
} from '../../utils/crypto.js';

const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_OTP_ATTEMPTS = 5;
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

function mapUserToDto(user: {
  id: string;
  email: string;
  emailVerified: boolean;
  createdAt: Date;
  profile: { displayName: string; avatarUrl: string | null; bio: string | null } | null;
  preferences: { theme: string; timezone: string } | null;
}): UserDto {
  return {
    id: user.id,
    email: user.email,
    emailVerified: user.emailVerified,
    profile: {
      displayName: user.profile?.displayName || user.email,
      avatarUrl: user.profile?.avatarUrl ?? null,
      bio: user.profile?.bio ?? null,
    },
    preferences: {
      theme: (user.preferences?.theme as 'LIGHT' | 'DARK' | 'SYSTEM') || 'SYSTEM',
      timezone: user.preferences?.timezone || 'UTC',
    },
    createdAt: user.createdAt.toISOString(),
  };
}

export const authService = {
  async register(input: RegisterInput) {
    // Ensure Gmail transport is configured before creating any account
    mailService.assertReady();

    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing) {
      if (!existing.emailVerified) {
        throw new AppError(
          'This email is already registered but not verified yet. Enter your OTP or request a new one.',
          409,
          'EMAIL_NOT_VERIFIED'
        );
      }
      throw AppError.conflict('An account with this email already exists');
    }

    const userId = uuidv4();
    const passwordHash = await hashPassword(input.password);
    const otp = generateOtpCode();
    const otpHash = hashOtp(userId, otp);
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    const user = await prisma.$transaction(async (tx) => {
      return tx.user.create({
        data: {
          id: userId,
          email: input.email,
          passwordHash,
          emailVerified: false,
          profile: {
            create: {
              displayName: input.displayName,
            },
          },
          preferences: {
            create: {
              theme: 'DARK',
              timezone: 'UTC',
            },
          },
          notificationPreferences: {
            createMany: {
              data: Object.values(NotificationCategory).map((category) => ({
                category,
                enabled: true,
              })),
            },
          },
          verificationTokens: {
            create: {
              tokenHash: otpHash,
              expiresAt,
            },
          },
        },
        include: {
          profile: true,
          preferences: true,
        },
      });
    });

    try {
      await mailService.sendSignupOtpEmail({
        toEmail: user.email,
        displayName: input.displayName,
        otp,
      });
    } catch (err) {
      // Roll back the unverified account if Gmail delivery failed so user can retry cleanly
      await prisma.user.delete({ where: { id: user.id } }).catch(() => {});
      throw err;
    }

    return {
      message: `A 6-digit OTP has been sent to ${user.email}. Enter it below to authorize your account.`,
      email: user.email,
      user: mapUserToDto(user),
    };
  },

  async verifyEmail(input: VerifyEmailInput) {
    const user = await prisma.user.findUnique({ where: { email: input.email } });
    if (!user) {
      throw AppError.badRequest('Invalid email or OTP code');
    }

    if (user.emailVerified) {
      return { message: 'Email is already verified. You can sign in.' };
    }

    const now = new Date();
    const tokenRecord = await prisma.emailVerificationToken.findFirst({
      where: {
        userId: user.id,
        usedAt: null,
        expiresAt: { gt: now },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!tokenRecord) {
      throw AppError.badRequest('OTP has expired or was not found. Please request a new OTP.');
    }

    const candidateHash = hashOtp(user.id, input.otp);
    const matches = constantTimeEqualHex(tokenRecord.tokenHash, candidateHash);

    if (!matches) {
      const nextAttempts = tokenRecord.failedAttempts + 1;
      const exhausted = nextAttempts >= MAX_OTP_ATTEMPTS;

      await prisma.emailVerificationToken.update({
        where: { id: tokenRecord.id },
        data: {
          failedAttempts: nextAttempts,
          ...(exhausted ? { usedAt: now } : {}),
        },
      });

      if (exhausted) {
        throw AppError.badRequest(
          'Too many incorrect OTP attempts. This code has been invalidated—please request a new OTP.'
        );
      }

      const remaining = MAX_OTP_ATTEMPTS - nextAttempts;
      throw AppError.badRequest(
        `Incorrect OTP code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
      );
    }

    await prisma.$transaction(async (tx) => {
      // Atomic conditional consume prevents race condition reuse
      const consumed = await tx.emailVerificationToken.updateMany({
        where: {
          id: tokenRecord.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });

      if (consumed.count !== 1) {
        throw AppError.conflict('This OTP has already been used');
      }

      await tx.user.update({
        where: { id: user.id },
        data: { emailVerified: true },
      });
    });

    return { message: 'Email verified successfully! Your account is authorized—you can now sign in.' };
  },

  async resendVerification(input: ResendVerificationInput) {
    mailService.assertReady();

    const user = await prisma.user.findUnique({
      where: { email: input.email },
      include: { profile: true },
    });

    // Avoid revealing account status unnecessarily if already verified or non-existent
    if (!user || user.emailVerified) {
      return {
        message: 'If your account is awaiting verification, a new 6-digit OTP has been sent to your email.',
      };
    }

    const otp = generateOtpCode();
    const otpHash = hashOtp(user.id, otp);
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    await prisma.$transaction(async (tx) => {
      await tx.emailVerificationToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      });

      await tx.emailVerificationToken.create({
        data: {
          userId: user.id,
          tokenHash: otpHash,
          expiresAt,
        },
      });
    });

    await mailService.sendSignupOtpEmail({
      toEmail: user.email,
      displayName: user.profile?.displayName || user.email,
      otp,
    });

    return {
      message: 'A new 6-digit OTP has been sent to your email address.',
    };
  },

  async login(
    input: LoginInput,
    meta: { existingCookie?: string; userAgent?: string; ipAddress?: string }
  ) {
    const user = await prisma.user.findUnique({
      where: { email: input.email },
      include: {
        profile: true,
        preferences: true,
      },
    });

    if (!user || !user.isActive) {
      throw AppError.unauthorized('Invalid email or password');
    }

    const isPasswordValid = await verifyPassword(user.passwordHash, input.password);
    if (!isPasswordValid) {
      throw AppError.unauthorized('Invalid email or password');
    }

    if (!user.emailVerified) {
      throw new AppError(
        'Please verify your email address before signing in.',
        403,
        'EMAIL_NOT_VERIFIED'
      );
    }

    const rawSessionToken = generateOpaqueToken(32);
    const tokenHash = hashToken(rawSessionToken);
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

    const session = await prisma.$transaction(async (tx) => {
      // Regenerate session: revoke previous cookie session if one existed
      if (meta.existingCookie) {
        const oldHash = hashToken(meta.existingCookie);
        await tx.session.updateMany({
          where: { tokenHash: oldHash, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      return tx.session.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
          userAgent: meta.userAgent?.slice(0, 255) || null,
          ipAddress: meta.ipAddress?.slice(0, 64) || null,
        },
      });
    });

    const csrfToken = computeCsrfToken(session.id);

    return {
      user: mapUserToDto(user),
      rawSessionToken,
      csrfToken,
      expiresAt,
    };
  },

  async logout(rawSessionCookie: string | undefined) {
    if (rawSessionCookie) {
      const tokenHash = hashToken(rawSessionCookie);
      await prisma.session.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
  },

  async getMe(userId: string, sessionId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true, preferences: true },
    });

    if (!user) {
      throw AppError.notFound('User account not found');
    }

    return {
      user: mapUserToDto(user),
      csrfToken: computeCsrfToken(sessionId),
    };
  },

  async updateMe(userId: string, input: UpdateProfileInput) {
    const updated = await prisma.user.update({
      where: { id: userId },
      data: {
        profile: {
          upsert: {
            create: {
              displayName: input.displayName || 'TaskFlow User',
              bio: input.bio ?? null,
            },
            update: {
              ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
              ...(input.bio !== undefined ? { bio: input.bio } : {}),
            },
          },
        },
      },
      include: { profile: true, preferences: true },
    });

    return mapUserToDto(updated);
  },

  async getPreferences(userId: string) {
    const prefs = await prisma.userPreferences.findUnique({ where: { userId } });
    return {
      theme: (prefs?.theme as 'LIGHT' | 'DARK' | 'SYSTEM') || 'DARK',
      timezone: prefs?.timezone || 'UTC',
    };
  },

  async updatePreferences(userId: string, input: UpdatePreferencesInput) {
    const prefs = await prisma.userPreferences.upsert({
      where: { userId },
      create: {
        userId,
        theme: input.theme || 'DARK',
        timezone: input.timezone || 'UTC',
      },
      update: {
        ...(input.theme !== undefined ? { theme: input.theme } : {}),
        ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
      },
    });

    return {
      theme: prefs.theme as 'LIGHT' | 'DARK' | 'SYSTEM',
      timezone: prefs.timezone,
    };
  },

  async requestPasswordReset(input: PasswordResetRequestInput) {
    const user = await prisma.user.findUnique({ where: { email: input.email } });
    let devResetToken: string | undefined;

    if (user && user.isActive) {
      const rawToken = generateOpaqueToken(32);
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

      await prisma.$transaction(async (tx) => {
        await tx.passwordResetToken.updateMany({
          where: { userId: user.id, usedAt: null },
          data: { usedAt: new Date() },
        });
        await tx.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash,
            expiresAt,
          },
        });
      });

      if (env.NODE_ENV === 'development') {
        devResetToken = rawToken;
        console.log(`[DEV PASSWORD RESET] User: ${user.email} | Token: ${rawToken}`);
      }
    }

    // Phase 1 §12: Do not reveal whether email exists
    return {
      message: 'If an account with that email exists, password reset instructions have been issued.',
      ...(env.NODE_ENV === 'development' && devResetToken ? { devResetToken } : {}),
    };
  },

  async confirmPasswordReset(input: PasswordResetConfirmInput) {
    const tokenHash = hashToken(input.token.trim());
    const now = new Date();
    const newHash = await hashPassword(input.newPassword);

    await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const tokenRecord = await tx.passwordResetToken.findUnique({
        where: { tokenHash },
      });

      if (!tokenRecord || tokenRecord.usedAt !== null || tokenRecord.expiresAt <= now) {
        throw AppError.badRequest('Password reset token is invalid or has expired');
      }

      const consumed = await tx.passwordResetToken.updateMany({
        where: {
          id: tokenRecord.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });

      if (consumed.count !== 1) {
        throw AppError.conflict('This password reset token has already been used');
      }

      await tx.user.update({
        where: { id: tokenRecord.userId },
        data: { passwordHash: newHash },
      });

      // Revoke all active sessions on password reset
      await tx.session.updateMany({
        where: { userId: tokenRecord.userId, revokedAt: null },
        data: { revokedAt: now },
      });
    });

    return { message: 'Password updated successfully. Please sign in with your new password.' };
  },

  async deleteAccount(userId: string) {
    // Phase 0 Rules 16 & 50: Block deletion if unresolved created tasks or active assignments exist
    const activeCreatedTasks = await prisma.task.findMany({
      where: {
        creatorId: userId,
        deletedAt: null,
      },
      include: {
        assignments: {
          where: {
            status: { notIn: ['REMOVED', 'EXPIRED', 'DECLINED'] },
          },
        },
      },
    });

    const unresolvedCreated = activeCreatedTasks.filter((t) => {
      if (t.assignments.length === 0) return true; // Unassigned active task still open
      return t.assignments.some((a) => a.status !== 'APPROVED');
    });

    if (unresolvedCreated.length > 0) {
      throw AppError.conflict(
        `Account deletion is blocked: you have ${unresolvedCreated.length} unresolved created task(s). Please complete or delete them first.`
      );
    }

    const activeAssignmentsCount = await prisma.taskAssignment.count({
      where: {
        assigneeId: userId,
        status: { in: ['PENDING_ACCEPTANCE', 'ACCEPTED', 'IN_PROGRESS', 'SUBMITTED', 'CHANGES_REQUESTED'] },
        task: { deletedAt: null },
      },
    });

    if (activeAssignmentsCount > 0) {
      throw AppError.conflict(
        `Account deletion is blocked: you still have ${activeAssignmentsCount} active task assignment(s) pending completion or unassignment.`
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.user.update({
        where: { id: userId },
        data: { isActive: false },
      });
    });

    return { message: 'Account deactivated and all active sessions revoked.' };
  },
};
