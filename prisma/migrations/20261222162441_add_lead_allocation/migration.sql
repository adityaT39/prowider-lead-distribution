-- CreateEnum
CREATE TYPE "lead_status" AS ENUM ('PENDING', 'ALLOCATED');

-- AlterTable
ALTER TABLE "leads" ADD COLUMN     "pending_reason" TEXT DEFAULT 'Waiting for allocation.',
ADD COLUMN     "status" "lead_status" NOT NULL DEFAULT 'PENDING';

-- AlterTable
ALTER TABLE "providers" ADD COLUMN     "quota_month" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "quota_used" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "services" ADD COLUMN     "rotation_position" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "lead_assignments" (
    "lead_id" INTEGER NOT NULL,
    "provider_id" INTEGER NOT NULL,
    "assigned_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lead_assignments_pkey" PRIMARY KEY ("lead_id","provider_id")
);

-- CreateIndex
CREATE INDEX "lead_assignments_provider_id_assigned_at_idx" ON "lead_assignments"("provider_id", "assigned_at");

-- CreateIndex
CREATE INDEX "leads_status_idx" ON "leads"("status");

-- AddForeignKey
ALTER TABLE "lead_assignments" ADD CONSTRAINT "lead_assignments_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lead_assignments" ADD CONSTRAINT "lead_assignments_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Prisma's schema language cannot express these checks.
ALTER TABLE "providers" ADD CONSTRAINT "providers_quota_used_check"
    CHECK ("quota_used" BETWEEN 0 AND "monthly_quota");

ALTER TABLE "leads" ADD CONSTRAINT "leads_pending_reason_check"
    CHECK (("status" = 'PENDING') = ("pending_reason" IS NOT NULL));
