-- 003 used IS NOT NULL by mistake, so it copied nothing.
UPDATE notes SET content = body WHERE content IS NULL;