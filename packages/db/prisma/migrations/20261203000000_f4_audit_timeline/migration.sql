-- F4 audit and activity timeline (spec §20, §8).
-- Every audit record keeps: actor, tenant, action, entity, time, request id,
-- redacted before/after values, reason and source.

ALTER TABLE "activity_events" ADD COLUMN     "corrects_event_id" UUID,
ADD COLUMN     "metadata" JSONB,
ADD COLUMN     "reason" TEXT,
ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'user';

ALTER TABLE "activity_events"
  ADD CONSTRAINT "activity_events_source_check"
    CHECK ("source" IN ('user', 'system', 'platform', 'integration')),
  ADD CONSTRAINT "activity_events_reason_length" CHECK (char_length("reason") <= 1000),
  -- A correction never corrects itself.
  ADD CONSTRAINT "activity_events_correction_not_self" CHECK ("corrects_event_id" <> "id");

CREATE INDEX "activity_events_tenant_id_actor_id_occurred_at_idx" ON "activity_events"("tenant_id", "actor_id", "occurred_at");
CREATE INDEX "activity_events_corrects_event_id_idx" ON "activity_events"("corrects_event_id");

ALTER TABLE "activity_events" ADD CONSTRAINT "activity_events_corrects_event_id_fkey" FOREIGN KEY ("corrects_event_id") REFERENCES "activity_events"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- Spec §8: append-only history. The app role already has no UPDATE/DELETE privilege;
-- this trigger also stops the owner account and any future role from editing a
-- record. Mistakes are fixed by adding a correction record that points at the old one.
-- (Rows still go when their whole company is deleted, through the tenant cascade.)
CREATE OR REPLACE FUNCTION activity_events_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'activity_events is append-only: add a correction record instead'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

CREATE TRIGGER activity_events_no_update
  BEFORE UPDATE ON "activity_events"
  FOR EACH ROW EXECUTE FUNCTION activity_events_append_only();
