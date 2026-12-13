-- AlterTable
ALTER TABLE "email_verification_tokens" ADD COLUMN     "failedAttempts" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "email_verification_tokens_userId_expiresAt_idx" ON "email_verification_tokens"("userId", "expiresAt");
