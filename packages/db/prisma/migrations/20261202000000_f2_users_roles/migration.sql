-- F2 users, roles and team: employment details, status history, role descriptions,
-- invitation resend time (spec §6.2).

-- CreateEnum
CREATE TYPE "EmploymentType" AS ENUM ('EMPLOYEE', 'CONTRACTOR', 'SUBCONTRACTOR');

-- AlterTable
ALTER TABLE "invitations" ADD COLUMN     "last_sent_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "memberships" ADD COLUMN     "employee_number" TEXT,
ADD COLUMN     "employment_type" "EmploymentType",
ADD COLUMN     "job_title" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "status_changed_at" TIMESTAMPTZ(6),
ADD COLUMN     "status_reason" TEXT;

-- AlterTable
ALTER TABLE "roles" ADD COLUMN     "description" TEXT;


-- Employment details given at invitation time
-- AlterTable
ALTER TABLE "invitations" ADD COLUMN     "employment_type" "EmploymentType",
ADD COLUMN     "job_title" TEXT;

