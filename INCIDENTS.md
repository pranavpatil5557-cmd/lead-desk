# Incidents

I used Claude heavily on this assignment. It pointed out most of the causes and suggested
the code. I set up the app, applied each fix, ran the tests and checked the results. The
full chat is in TRANSCRIPT.md.

## 1. Late-night leads missing from the summary

**How I found it:** I read `server/lib/digest.js` and saw that the end time had
`+05:30` but the start time had no timezone. I wrote a test that runs in UTC, like
the live server. It showed the summary starting at 5:30 AM IST instead of 12:00 AM.

**Cause:** The README said the server clock is in IST because it runs in Mumbai, but
AWS Lambda uses UTC in every region. Midnight UTC is 5:30 AM IST, so leads that came
in between 12:00 AM and 5:30 AM were left out. It works on a laptop in India because
the laptop's clock is already in IST.

**Fix:** I added `+05:30` to the start time, so it always means midnight in India,
whatever timezone the server uses.

**Test:** `test/digest.test.js` sets the timezone to UTC and checks the start and end
times. It failed before the fix and passes now.



## 2. Notes show up empty

**How I found it:** The app reads notes from the `content` column, so I checked the
migration that created it, `003_notes_content.sql`. It copies the old notes with
`WHERE content IS NOT NULL`.

**Cause:** `content` was a new column, so it was empty (NULL) for every old note. The
condition only matched notes that already had content, so nothing was copied. The old
text was still safe in the `body` column.

**Fix:** I added a new migration, `004_backfill_notes_content.sql`, which copies `body`
to `content` where `content IS NULL`. I did not edit 003 because it has already run in
production and will not run again. Notes added after 003 are not changed. I also updated
`seed.js` so the sample notes fill in `content`.

**Test:** `test/notes.test.js` adds an old note that only has `body`, runs the
migration and checks that its text shows. It failed before the fix and passes now.



## 3. Manager sees another team's leads

**How I found it:** I signed in as Meera Shah, the accounts manager. Her list showed
all 400 leads, including the sales ones. I then checked `server/lib/access.js`, which
decides who can see which leads.

**Cause:** Admins and managers were treated as the same, so managers got every lead.
Opening a lead or adding a note also looked it up only by its ID and never checked the
team, so a user could reach any lead by its ID.

**Fix:** Managers now only get leads where the team matches their own. I also added
`findLead` in `server/app.js`, which uses the same rule for opening a lead and adding a
note. If the user is not allowed to see the lead, they get a 404.

**Test:** `test/access.test.js` checks that an accounts manager lists only accounts
leads, and cannot open or add notes to a sales lead. Both tests failed before the fix
and pass now.



## 4. Leads today counter drops to zero

**How I found it:** I restarted the server and the Dashboard counter went back to 0,
even though today's leads were still in the list. In `server/app.js` I saw that the
count was a variable, `let leadsToday = 0`.

**Cause:** The count was kept in the server's memory, not in the database. On the live
site, AWS Lambda runs several copies of the server. Each copy has its own count, and a
new copy starts at 0. A laptop runs only one copy, so the problem does not show there.
The day also changed at midnight UTC on the live server, not midnight in India.

**Fix:** I removed the variable. `/api/stats` now counts the leads in the database that
were created since midnight IST, so every copy gives the same number.

**Test:** `test/stats.test.js` adds leads straight to the database, as if another copy
had saved them, and checks that only today's IST leads are counted. It failed before the
fix and passes now.



## 5. Leads list is slow

**How I found it:** I read the `/api/leads` code in `server/app.js` and saw database
queries inside a loop over the leads. My test counted 23 queries for only 20 leads.

**Cause:** The list ran one query to get the leads, then up to 2 more for every lead:
one for the owner's name and one to count its notes. The README says each query takes
about 10 ms on the live site. With the 400 sample leads that is 669 queries, or about
6.7 seconds. On a laptop the database is a local file, so the delay does not show.

**Fix:** The list now gets the leads, owner names and note counts in one query. I also
added an index on `notes.lead_id` in `005_notes_lead_index.sql`, so counting the notes
for each lead is quick.

**Test:** `test/list.test.js` adds 20 leads and checks that the API uses only 2 queries:
one for the signed-in user and one for the list. It also checks the owner names and note
counts. It failed before the fix and passes now.



## 6. Duplicate leads and thank-you emails

**How I found it:** I used Claude to help trace this one. The form sends a
`submission_id` with each enquiry, but the server only stored it and never checked it.
My test sent the same enquiry three times and got 3 leads instead of 1.

**Cause:** When someone taps Send twice, both requests have the same `submission_id`,
but nothing stopped the second one. The email was also sent before the lead was saved,
so every tap sent an email.

**Fix:** `006_unique_submission_id.sql` adds a unique index, so the database refuses a
second copy. This works even when two copies of the server get the requests at the same
time. The server now saves first and only emails if the lead is new. The Send button is
also disabled while sending. The migration merges old duplicates into the first lead and
keeps their notes and owner.

**Trade-off:** If the email fails after the lead is saved, a retry will not send it
again. I chose this because losing a lead is worse than missing a thank-you email.

**Test:** `test/duplicates.test.js` checks that repeated sends create one lead and one
email, and that the migration merges old duplicates. Both tests failed before the fix
and pass now.