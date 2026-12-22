-- CreateEnum
CREATE TYPE "notification_status" AS ENUM ('PENDING', 'SENT', 'FAILED');

-- CreateTable
CREATE TABLE "notifications" (
    "lead_id" INTEGER NOT NULL,
    "provider_id" INTEGER NOT NULL,
    "status" "notification_status" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("lead_id","provider_id")
);

-- CreateTable
CREATE TABLE "mail_server" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "is_down" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "mail_server_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notifications_status_idx" ON "notifications"("status");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_lead_id_provider_id_fkey" FOREIGN KEY ("lead_id", "provider_id") REFERENCES "lead_assignments"("lead_id", "provider_id") ON DELETE CASCADE ON UPDATE CASCADE;
