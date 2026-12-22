-- CreateEnum
CREATE TYPE "allocation_role" AS ENUM ('MANDATORY', 'ROTATING');

-- CreateTable
CREATE TABLE "services" (
    "id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "providers" (
    "id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "monthly_quota" INTEGER NOT NULL DEFAULT 10,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "providers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "provider_services" (
    "service_id" INTEGER NOT NULL,
    "provider_id" INTEGER NOT NULL,
    "role" "allocation_role" NOT NULL,
    "rotation_order" INTEGER,

    CONSTRAINT "provider_services_pkey" PRIMARY KEY ("service_id","provider_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "services_name_key" ON "services"("name");

-- CreateIndex
CREATE UNIQUE INDEX "providers_name_key" ON "providers"("name");

-- CreateIndex
CREATE INDEX "provider_services_provider_id_idx" ON "provider_services"("provider_id");

-- CreateIndex
CREATE UNIQUE INDEX "provider_services_service_id_rotation_order_key" ON "provider_services"("service_id", "rotation_order");

-- AddForeignKey
ALTER TABLE "provider_services" ADD CONSTRAINT "provider_services_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "services"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "provider_services" ADD CONSTRAINT "provider_services_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Prisma's schema language cannot express these checks.
ALTER TABLE "providers" ADD CONSTRAINT "providers_monthly_quota_check" CHECK ("monthly_quota" >= 0);

ALTER TABLE "provider_services" ADD CONSTRAINT "provider_services_rotation_order_check"
    CHECK (("role" = 'ROTATING') = ("rotation_order" IS NOT NULL));
