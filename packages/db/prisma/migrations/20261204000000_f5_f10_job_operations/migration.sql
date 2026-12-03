-- F5-F10 job operations: jobs, checklists, scheduling, staff app, notifications, evidence.

-- CreateEnum
CREATE TYPE "ApprovalPolicy" AS ENUM ('NONE', 'SUPERVISOR', 'CUSTOMER', 'BOTH');

-- CreateEnum
CREATE TYPE "JobPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "ChecklistResponseType" AS ENUM ('CHECKBOX', 'YES_NO', 'TEXT', 'NUMBER', 'DATE', 'SELECT');

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'ON_HOLD', 'SUBMITTED', 'AWAITING_APPROVAL', 'REWORK_REQUIRED', 'COMPLETED', 'CANCELLED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "AssignmentStatus" AS ENUM ('ASSIGNED', 'ACCEPTED', 'REMOVED');

-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('OPEN', 'DONE');

-- CreateEnum
CREATE TYPE "CommentKind" AS ENUM ('COMMENT', 'ISSUE');

-- CreateEnum
CREATE TYPE "EvidenceType" AS ENUM ('BEFORE', 'AFTER', 'PROGRESS', 'ISSUE', 'DOCUMENT', 'OTHER');

-- CreateEnum
CREATE TYPE "EvidenceVisibility" AS ENUM ('INTERNAL', 'CUSTOMER_VISIBLE');

-- CreateEnum
CREATE TYPE "EvidenceStatus" AS ENUM ('PENDING', 'AVAILABLE', 'REJECTED');

-- CreateEnum
CREATE TYPE "CaptureSource" AS ENUM ('CAMERA', 'GALLERY', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "NotificationChannel" AS ENUM ('IN_APP', 'EMAIL', 'PUSH');

-- CreateEnum
CREATE TYPE "NotificationStatus" AS ENUM ('PENDING', 'SENT', 'READ', 'FAILED', 'SKIPPED');

-- AlterTable
ALTER TABLE "tenants" ADD COLUMN     "job_sequence" INTEGER NOT NULL DEFAULT 1000;

-- CreateTable
CREATE TABLE "job_types" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "default_duration_minutes" INTEGER,
    "default_priority" "JobPriority" NOT NULL DEFAULT 'NORMAL',
    "billable_default" BOOLEAN NOT NULL DEFAULT true,
    "approval_policy" "ApprovalPolicy" NOT NULL DEFAULT 'NONE',
    "checklist_family_id" UUID,
    "required_evidence" JSONB NOT NULL DEFAULT '[]',
    "status" "RecordStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "job_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checklist_templates" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "family_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "job_type_id" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "checklist_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "checklist_items" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "section" TEXT,
    "label" TEXT NOT NULL,
    "response_type" "ChecklistResponseType" NOT NULL DEFAULT 'CHECKBOX',
    "required" BOOLEAN NOT NULL DEFAULT true,
    "evidence_required" BOOLEAN NOT NULL DEFAULT false,
    "options" JSONB,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "checklist_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jobs" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "job_number" INTEGER NOT NULL,
    "branch_id" UUID,
    "customer_id" UUID NOT NULL,
    "site_id" UUID,
    "job_type_id" UUID,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "instructions" TEXT,
    "materials" TEXT,
    "status" "JobStatus" NOT NULL DEFAULT 'DRAFT',
    "priority" "JobPriority" NOT NULL DEFAULT 'NORMAL',
    "scheduled_start" TIMESTAMPTZ(6),
    "scheduled_end" TIMESTAMPTZ(6),
    "estimated_minutes" INTEGER,
    "billable" BOOLEAN NOT NULL DEFAULT true,
    "approval_policy" "ApprovalPolicy" NOT NULL DEFAULT 'NONE',
    "checklist_template_id" UUID,
    "required_evidence" JSONB NOT NULL DEFAULT '[]',
    "status_reason" TEXT,
    "created_by" UUID,
    "started_at" TIMESTAMPTZ(6),
    "submitted_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "cancelled_at" TIMESTAMPTZ(6),
    "overdue_notified_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_assignments" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "assignment_status" "AssignmentStatus" NOT NULL DEFAULT 'ASSIGNED',
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "assigned_by" UUID,
    "removed_at" TIMESTAMPTZ(6),
    "removed_reason" TEXT,

    CONSTRAINT "job_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_tasks" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "status" "TaskStatus" NOT NULL DEFAULT 'OPEN',
    "required" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "completed_by" UUID,
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_comments" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "author_id" UUID,
    "kind" "CommentKind" NOT NULL DEFAULT 'COMMENT',
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_comments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_checklist_responses" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "response" JSONB NOT NULL,
    "note" TEXT,
    "completed_by" UUID,
    "completed_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_checklist_responses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evidence_files" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "uploaded_by" UUID NOT NULL,
    "object_key" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "media_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "sha256_hash" TEXT,
    "status" "EvidenceStatus" NOT NULL DEFAULT 'PENDING',
    "received_at" TIMESTAMPTZ(6),
    "client_captured_at" TIMESTAMPTZ(6),
    "capture_source" "CaptureSource" NOT NULL DEFAULT 'UNKNOWN',
    "visibility" "EvidenceVisibility" NOT NULL DEFAULT 'INTERNAL',
    "evidence_type" "EvidenceType" NOT NULL DEFAULT 'OTHER',
    "caption" TEXT,
    "checklist_item_id" UUID,
    "deletion_requested_at" TIMESTAMPTZ(6),
    "deletion_requested_by" UUID,
    "deletion_reason" TEXT,
    "deleted_at" TIMESTAMPTZ(6),
    "deleted_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "evidence_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "channel" "NotificationChannel" NOT NULL,
    "event_type" TEXT NOT NULL,
    "status" "NotificationStatus" NOT NULL DEFAULT 'PENDING',
    "payload" JSONB NOT NULL,
    "dedupe_key" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "sent_at" TIMESTAMPTZ(6),
    "read_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_preferences" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "event_type" TEXT NOT NULL,
    "channel" "NotificationChannel" NOT NULL,
    "enabled" BOOLEAN NOT NULL,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "job_types_tenant_id_name_key" ON "job_types"("tenant_id", "name");

-- CreateIndex
CREATE INDEX "checklist_templates_tenant_id_active_idx" ON "checklist_templates"("tenant_id", "active");

-- CreateIndex
CREATE UNIQUE INDEX "checklist_templates_family_id_version_key" ON "checklist_templates"("family_id", "version");

-- CreateIndex
CREATE INDEX "checklist_items_template_id_sort_order_idx" ON "checklist_items"("template_id", "sort_order");

-- CreateIndex
CREATE INDEX "jobs_tenant_id_status_scheduled_start_idx" ON "jobs"("tenant_id", "status", "scheduled_start");

-- CreateIndex
CREATE INDEX "jobs_tenant_id_scheduled_start_idx" ON "jobs"("tenant_id", "scheduled_start");

-- CreateIndex
CREATE INDEX "jobs_tenant_id_customer_id_idx" ON "jobs"("tenant_id", "customer_id");

-- CreateIndex
CREATE UNIQUE INDEX "jobs_tenant_id_job_number_key" ON "jobs"("tenant_id", "job_number");

-- CreateIndex
CREATE INDEX "job_assignments_tenant_id_user_id_assignment_status_idx" ON "job_assignments"("tenant_id", "user_id", "assignment_status");

-- CreateIndex
CREATE INDEX "job_assignments_job_id_idx" ON "job_assignments"("job_id");

-- CreateIndex
CREATE INDEX "job_tasks_job_id_sort_order_idx" ON "job_tasks"("job_id", "sort_order");

-- CreateIndex
CREATE INDEX "job_comments_job_id_created_at_idx" ON "job_comments"("job_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "job_checklist_responses_job_id_item_id_key" ON "job_checklist_responses"("job_id", "item_id");

-- CreateIndex
CREATE UNIQUE INDEX "evidence_files_object_key_key" ON "evidence_files"("object_key");

-- CreateIndex
CREATE INDEX "evidence_files_job_id_created_at_idx" ON "evidence_files"("job_id", "created_at");

-- CreateIndex
CREATE INDEX "evidence_files_tenant_id_status_idx" ON "evidence_files"("tenant_id", "status");

-- CreateIndex
CREATE INDEX "notifications_tenant_id_user_id_channel_created_at_idx" ON "notifications"("tenant_id", "user_id", "channel", "created_at");

-- CreateIndex
CREATE INDEX "notifications_status_created_at_idx" ON "notifications"("status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_tenant_id_user_id_channel_dedupe_key_key" ON "notifications"("tenant_id", "user_id", "channel", "dedupe_key");

-- CreateIndex
CREATE UNIQUE INDEX "notification_preferences_tenant_id_user_id_event_type_chann_key" ON "notification_preferences"("tenant_id", "user_id", "event_type", "channel");

-- AddForeignKey
ALTER TABLE "job_types" ADD CONSTRAINT "job_types_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checklist_templates" ADD CONSTRAINT "checklist_templates_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "checklist_items" ADD CONSTRAINT "checklist_items_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "checklist_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_site_id_fkey" FOREIGN KEY ("site_id") REFERENCES "customer_sites"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_job_type_id_fkey" FOREIGN KEY ("job_type_id") REFERENCES "job_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_checklist_template_id_fkey" FOREIGN KEY ("checklist_template_id") REFERENCES "checklist_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_assignments" ADD CONSTRAINT "job_assignments_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_tasks" ADD CONSTRAINT "job_tasks_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_comments" ADD CONSTRAINT "job_comments_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_checklist_responses" ADD CONSTRAINT "job_checklist_responses_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_checklist_responses" ADD CONSTRAINT "job_checklist_responses_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "checklist_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_files" ADD CONSTRAINT "evidence_files_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ---------------------------------------------------------------------------
-- Tenant isolation (spec §12): every new table is under Row-Level Security.
-- ---------------------------------------------------------------------------
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'job_types', 'checklist_templates', 'checklist_items', 'jobs', 'job_assignments',
    'job_tasks', 'job_checklist_responses', 'evidence_files', 'notifications',
    'notification_preferences'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING ("tenant_id" = app_current_tenant()) WITH CHECK ("tenant_id" = app_current_tenant())',
      t
    );
  END LOOP;
END
$$;

-- Comments and reported issues are never edited or deleted (spec §8).
ALTER TABLE "job_comments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "job_comments" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_read ON "job_comments" FOR SELECT USING ("tenant_id" = app_current_tenant());
CREATE POLICY tenant_insert ON "job_comments" FOR INSERT WITH CHECK ("tenant_id" = app_current_tenant());
REVOKE UPDATE, DELETE ON "job_comments" FROM workproof_app;

-- Evidence is never removed by the app: deletion is a soft delete with a reason.
REVOKE DELETE ON "evidence_files" FROM workproof_app;

-- ---------------------------------------------------------------------------
-- Checks the database enforces, not only the API.
-- ---------------------------------------------------------------------------
ALTER TABLE "jobs"
  ADD CONSTRAINT "jobs_schedule_order" CHECK ("scheduled_end" IS NULL OR "scheduled_start" IS NULL OR "scheduled_end" > "scheduled_start"),
  ADD CONSTRAINT "jobs_estimate_positive" CHECK ("estimated_minutes" IS NULL OR "estimated_minutes" > 0),
  ADD CONSTRAINT "jobs_number_positive" CHECK ("job_number" > 0);

ALTER TABLE "job_types"
  ADD CONSTRAINT "job_types_duration_positive" CHECK ("default_duration_minutes" IS NULL OR "default_duration_minutes" > 0);

ALTER TABLE "evidence_files"
  ADD CONSTRAINT "evidence_size_positive" CHECK ("size_bytes" > 0),
  ADD CONSTRAINT "evidence_hash_format" CHECK ("sha256_hash" IS NULL OR "sha256_hash" ~ '^[0-9a-f]{64}$'),
  -- A file is only AVAILABLE once the server has hashed it and recorded when it arrived.
  ADD CONSTRAINT "evidence_available_has_receipt" CHECK ("status" <> 'AVAILABLE' OR ("sha256_hash" IS NOT NULL AND "received_at" IS NOT NULL));

-- One live assignment per person per job (removed ones stay as history).
CREATE UNIQUE INDEX "job_assignments_active_unique" ON "job_assignments" ("job_id", "user_id")
  WHERE "assignment_status" <> 'REMOVED';

-- Only one active version of a checklist template at a time.
CREATE UNIQUE INDEX "checklist_templates_one_active" ON "checklist_templates" ("family_id")
  WHERE "active";

-- ---------------------------------------------------------------------------
-- Evidence integrity (spec §6.7, §8): the original file is never replaced.
-- Once a file is received, what it is (key, hash, size, type, uploader, job and
-- receipt time) can never change, from any account. Visibility, caption and
-- deletion fields may change; those changes are written to the activity log.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION evidence_files_keep_original() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."object_key" IS DISTINCT FROM OLD."object_key"
     OR NEW."job_id" IS DISTINCT FROM OLD."job_id"
     OR NEW."tenant_id" IS DISTINCT FROM OLD."tenant_id"
     OR NEW."uploaded_by" IS DISTINCT FROM OLD."uploaded_by"
     OR (OLD."status" <> 'PENDING' AND (
          NEW."sha256_hash" IS DISTINCT FROM OLD."sha256_hash"
          OR NEW."size_bytes" IS DISTINCT FROM OLD."size_bytes"
          OR NEW."media_type" IS DISTINCT FROM OLD."media_type"
          OR NEW."received_at" IS DISTINCT FROM OLD."received_at"
          OR NEW."status" IS DISTINCT FROM OLD."status"))
  THEN
    RAISE EXCEPTION 'evidence originals cannot be changed: upload a new file instead'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER evidence_files_keep_original
  BEFORE UPDATE ON "evidence_files"
  FOR EACH ROW EXECUTE FUNCTION evidence_files_keep_original();
