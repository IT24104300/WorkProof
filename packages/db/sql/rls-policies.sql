-- Row-Level Security policies (spec §12 "Tenant isolation"). Defence in depth:
-- the API also filters by tenant on every query. This file is the readable source;
-- the same SQL ships as migration 20261128000100_rls. Add new tenant tables to both.
--
-- How it works: withTenant() in src/with-tenant.ts runs
--   SELECT set_config('app.tenant_id', '<uuid>', true)
-- at the start of each transaction. Outside withTenant the setting is empty, so
-- these tables return no rows and reject writes.
--
-- FORCE makes the policies apply to the table owner too (the app's DB user),
-- so a missing withTenant() fails closed instead of leaking data.
--
-- Deliberately NOT under RLS (looked up before a tenant is known, or global):
--   tenants, users, sessions, memberships, invitations (by token hash),
--   roles (system roles have tenant_id NULL), permissions, role_permissions, outbox_events.
-- The API must always scope those by tenant itself.

CREATE OR REPLACE FUNCTION app_current_tenant() RETURNS uuid
  LANGUAGE sql STABLE
  AS $$ SELECT NULLIF(current_setting('app.tenant_id', true), '')::uuid $$;

-- branches
ALTER TABLE "branches" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "branches" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "branches"
  USING ("tenant_id" = app_current_tenant())
  WITH CHECK ("tenant_id" = app_current_tenant());

-- customers
ALTER TABLE "customers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "customers" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "customers"
  USING ("tenant_id" = app_current_tenant())
  WITH CHECK ("tenant_id" = app_current_tenant());

-- customer_sites
ALTER TABLE "customer_sites" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "customer_sites" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "customer_sites"
  USING ("tenant_id" = app_current_tenant())
  WITH CHECK ("tenant_id" = app_current_tenant());

-- customer_contacts
ALTER TABLE "customer_contacts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "customer_contacts" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "customer_contacts"
  USING ("tenant_id" = app_current_tenant())
  WITH CHECK ("tenant_id" = app_current_tenant());

-- activity_events (append-only: no UPDATE/DELETE policy, so those are denied)
ALTER TABLE "activity_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "activity_events" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_read ON "activity_events" FOR SELECT
  USING ("tenant_id" = app_current_tenant());
CREATE POLICY tenant_insert ON "activity_events" FOR INSERT
  WITH CHECK ("tenant_id" = app_current_tenant());

-- customer_notes (F3): read, add, and delete only when anonymising; never edit.
-- Migration 20261202100000_f3_customers.
ALTER TABLE "customer_notes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "customer_notes" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_read ON "customer_notes" FOR SELECT
  USING ("tenant_id" = app_current_tenant());
CREATE POLICY tenant_insert ON "customer_notes" FOR INSERT
  WITH CHECK ("tenant_id" = app_current_tenant());
CREATE POLICY tenant_delete ON "customer_notes" FOR DELETE
  USING ("tenant_id" = app_current_tenant());
