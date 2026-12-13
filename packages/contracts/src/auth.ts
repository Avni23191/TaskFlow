import { z } from 'zod';

export const RegisterSchema = z.object({
  email: z.string().email('Please enter a valid email address').trim().toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must not exceed 128 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  displayName: z
    .string()
    .min(2, 'Name must be at least 2 characters')
    .max(64, 'Name must not exceed 64 characters')
    .trim(),
});

export type RegisterInput = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  email: z.string().email('Invalid email address').trim().toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export type LoginInput = z.infer<typeof LoginSchema>;

export const VerifyEmailSchema = z.object({
  email: z.string().email('Invalid email address').trim().toLowerCase(),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP must be a 6-digit numeric code'),
});

export type VerifyEmailInput = z.infer<typeof VerifyEmailSchema>;

export const ResendVerificationSchema = z.object({
  email: z.string().email('Invalid email address').trim().toLowerCase(),
});

export type ResendVerificationInput = z.infer<typeof ResendVerificationSchema>;

export const PasswordResetRequestSchema = z.object({
  email: z.string().email('Invalid email address').trim().toLowerCase(),
});

export type PasswordResetRequestInput = z.infer<typeof PasswordResetRequestSchema>;

export const PasswordResetConfirmSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must not exceed 128 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

export type PasswordResetConfirmInput = z.infer<typeof PasswordResetConfirmSchema>;

export const UpdateProfileSchema = z.object({
  displayName: z.string().min(2).max(64).trim().optional(),
  bio: z.string().max(300).trim().nullable().optional(),
});

export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;

export const UpdatePreferencesSchema = z.object({
  theme: z.enum(['LIGHT', 'DARK', 'SYSTEM']).optional(),
  timezone: z.string().min(1).max(64).optional(),
});

export type UpdatePreferencesInput = z.infer<typeof UpdatePreferencesSchema>;

export interface UserProfileDto {
  displayName: string;
  avatarUrl: string | null;
  bio: string | null;
}

export interface UserPreferencesDto {
  theme: 'LIGHT' | 'DARK' | 'SYSTEM';
  timezone: string;
}

export interface UserDto {
  id: string;
  email: string;
  emailVerified: boolean;
  profile: UserProfileDto;
  preferences: UserPreferencesDto;
  createdAt: string;
}
