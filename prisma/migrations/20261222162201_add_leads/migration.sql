-- CreateTable
CREATE TABLE "leads" (
    "id" SERIAL NOT NULL,
    "customer_name" TEXT NOT NULL,
    "mobile_number" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "service_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leads_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "leads_service_id_idx" ON "leads"("service_id");

-- CreateIndex
CREATE UNIQUE INDEX "leads_mobile_number_service_id_key" ON "leads"("mobile_number", "service_id");

-- AddForeignKey
ALTER TABLE "leads" ADD CONSTRAINT "leads_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "services"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Prisma's schema language cannot express this check.
ALTER TABLE "leads" ADD CONSTRAINT "leads_mobile_number_check" CHECK ("mobile_number" ~ '^[6-9][0-9]{9}$');
