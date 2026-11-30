-- Local development only: runs once when the Postgres volume is first created.
-- Gives the app role a login so the API connects as a user that RLS applies to
-- (see migration 20261130000000_app_role_and_checks). Never reuse this password
-- outside your laptop.
CREATE ROLE workproof_app LOGIN PASSWORD 'workproof_app' NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;
