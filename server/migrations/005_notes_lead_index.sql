-- The leads list counts notes for every lead, so look them up by lead_id.
CREATE INDEX IF NOT EXISTS idx_notes_lead_id ON notes (lead_id);