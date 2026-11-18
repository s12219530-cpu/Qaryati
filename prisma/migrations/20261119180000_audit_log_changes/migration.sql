-- Audit entries now record a typed action and the field-level changes.

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('CREATE', 'UPDATE', 'DELETE', 'APPROVE', 'REJECT');

-- AlterTable
ALTER TABLE "AuditLog"
    ALTER COLUMN "action" TYPE "AuditAction" USING "action"::"AuditAction",
    ADD COLUMN "changes" JSONB;

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");
