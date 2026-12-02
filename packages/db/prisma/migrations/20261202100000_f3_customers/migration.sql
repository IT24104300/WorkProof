-- F3 customer CRM: preferred contact channel, anonymisation, site access notes,
-- contact job titles, and append-only customer notes (spec §6.3).

-- CreateEnum
CREATE TYPE "ContactChannel" AS ENUM ('EMAIL', 'PHONE', 'SMS', 'WHATSAPP');

-- AlterTable
ALTER TABLE "customer_contacts" ADD COLUMN     "job_title" TEXT;

-- AlterTable
ALTER TABLE "customer_sites" ADD COLUMN     "access_notes" TEXT;

-- AlterTable
ALTER TABLE "customers" ADD COLUMN     "anonymized_at" TIMESTAMPTZ(6),
ADD COLUMN     "preferred_channel" "ContactChannel";

-- CreateTable
CREATE TABLE "customer_notes" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "customer_id" UUID NOT NULL,
    "author_id" UUID,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_notes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "customer_notes_tenant_id_customer_id_created_at_idx" ON "customer_notes"("tenant_id", "customer_id", "created_at");

-- AddForeignKey
ALTER TABLE "customer_notes" ADD CONSTRAINT "customer_notes_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Customer notes are tenant data: same Row-Level Security as the other customer
-- tables. Notes can never be edited (no UPDATE), so what was written stays as written.
-- DELETE exists only for anonymising a customer on request (spec §6.3).
ALTER TABLE "customer_notes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "customer_notes" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_read ON "customer_notes" FOR SELECT
  USING ("tenant_id" = app_current_tenant());
CREATE POLICY tenant_insert ON "customer_notes" FOR INSERT
  WITH CHECK ("tenant_id" = app_current_tenant());
CREATE POLICY tenant_delete ON "customer_notes" FOR DELETE
  USING ("tenant_id" = app_current_tenant());
REVOKE UPDATE ON "customer_notes" FROM workproof_app;
