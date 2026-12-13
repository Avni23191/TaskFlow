import argon2 from 'argon2';
import crypto from 'crypto';
import { env } from '../config/env.js';

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: env.ARGON_MEMORY_COST,
    timeCost: env.ARGON_TIME_COST,
    parallelism: env.ARGON_PARALLELISM,
  });
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

export function generateOpaqueToken(bytes: number = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

/**
 * Generates a cryptographically secure 6-digit numeric OTP (100000 - 999999).
 */
export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

/**
 * Binds an OTP to a specific userId and the server secret via HMAC-SHA256
 * so two users rolling the same 6-digit OTP never collide on tokenHash.
 */
export function hashOtp(userId: string, otp: string): string {
  return crypto
    .createHmac('sha256', env.SESSION_SECRET)
    .update(`${userId}:${otp}`)
    .digest('hex');
}

export function constantTimeEqualHex(aHex: string, bHex: string): boolean {
  const a = Buffer.from(aHex, 'hex');
  const b = Buffer.from(bHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function computeCsrfToken(sessionId: string): string {
  return crypto.createHmac('sha256', env.SESSION_SECRET).update(sessionId).digest('hex');
}

export function verifyCsrfToken(sessionId: string, providedToken: string | undefined): boolean {
  if (!providedToken) return false;
  const expected = computeCsrfToken(sessionId);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(providedToken, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Canonical ordering for undirected user pairs (e.g. Contacts)
 * Guarantees (userAId, userBId) uniqueness regardless of who initiated.
 */
export function canonicalUserPair(id1: string, id2: string): [string, string] {
  return id1 < id2 ? [id1, id2] : [id2, id1];
}
