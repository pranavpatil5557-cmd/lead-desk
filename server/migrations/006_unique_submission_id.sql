-- The same enquiry could be saved more than once. Keep the first copy of each.
-- Move notes from the extra copies to the first one.
UPDATE notes SET lead_id = (
  SELECT MIN(first.id) FROM leads AS extra
  JOIN leads AS first ON first.submission_id = extra.submission_id
  WHERE extra.id = notes.lead_id
)
WHERE lead_id IN (SELECT id FROM leads WHERE submission_id IS NOT NULL);

-- Keep the owner if only an extra copy was assigned to someone.
UPDATE leads SET owner_id = (
  SELECT extra.owner_id FROM leads AS extra
  WHERE extra.submission_id = leads.submission_id AND extra.owner_id IS NOT NULL
  ORDER BY extra.id LIMIT 1
)
WHERE owner_id IS NULL AND submission_id IS NOT NULL;

DELETE FROM leads
WHERE submission_id IS NOT NULL
  AND id NOT IN (SELECT MIN(id) FROM leads WHERE submission_id IS NOT NULL GROUP BY submission_id);

-- The database now refuses a second copy.
CREATE UNIQUE INDEX IF NOT EXISTS idx_leads_submission_id ON leads (submission_id);
