-- Spec §12 tenant isolation: the API must connect as a role that RLS applies to.
--
-- Postgres superusers and roles with BYPASSRLS ignore every RLS policy, so the
-- app may not use the owner/superuser account that runs migrations. It connects
-- as workproof_app (or a login role that is a member of it), which can read and
-- write rows but cannot change the schema or bypass RLS.
--
-- The role is created here WITHOUT a login or password. Each environment gives it
-- one outside migrations (infra/postgres/init/01-app-role.sql locally, a CI step,
-- or the cloud console in production), so no password is ever committed.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'workproof_app') THEN
    CREATE ROLE workproof_app NOLOGIN NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO workproof_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO workproof_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO workproof_app;
GRANT EXECUTE ON FUNCTION app_current_tenant() TO workproof_app;

-- Tables created by later migrations get the same grants automatically.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO workproof_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO workproof_app;

-- The app never touches migration history.
REVOKE ALL ON "_prisma_migrations" FROM workproof_app;

-- Audit log is append-only (spec F4): deny UPDATE/DELETE by privilege as well as by RLS.
REVOKE UPDATE, DELETE ON "activity_events" FROM workproof_app;

-- Spec §12: ISO codes, checked by the database, not only by the API.
ALTER TABLE "tenants"
  ADD CONSTRAINT "tenants_country_code_iso" CHECK ("country_code" ~ '^[A-Z]{2}$'),
  ADD CONSTRAINT "tenants_base_currency_iso" CHECK ("base_currency" ~ '^[A-Z]{3}$');
