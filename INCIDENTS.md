\# Incidents



\## 1. Late-night leads missing from the summary



\*\*How I found it:\*\* I read `server/lib/digest.js` and saw that the end time had

`+05:30` but the start time had no timezone. I wrote a test that runs in UTC, like

the live server. It showed the summary starting at 5:30 AM IST instead of 12:00 AM.



\*\*Cause:\*\* The README says the server clock is in IST because it runs in Mumbai, but

AWS Lambda uses UTC in every region. Midnight UTC is 5:30 AM IST, so leads that came

in between 12:00 AM and 5:30 AM were left out. It works on a laptop in India because

the laptop's clock is already in IST.



\*\*Fix:\*\* I added `+05:30` to the start time, so it always means midnight in India,

whatever timezone the server uses.



\*\*Test:\*\* `test/digest.test.js` sets the timezone to UTC and checks the start and end

times. It failed before the fix and passes now.

