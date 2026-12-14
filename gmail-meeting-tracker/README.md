# Meeting Request Tracker (Gmail → Google Sheets, Apps Script demo)

A Google Apps Script that turns meeting-request emails into a clean tracker in Google Sheets:

- **Logs** each email thread as one row: requester, company, topic, proposed times, last message, status.
- **No duplicates:** rows are keyed by the Gmail thread ID, so replies update the same row.
- **Status** is worked out automatically: *New*, *Needs reply*, *Waiting on them*, *Confirmed*.
- **Follow-ups:** if you replied and heard nothing for 3 days, it creates a **draft** reply in Gmail. It never sends anything by itself.
- **Summary** sheet with counts per status.
- Runs on demand from a menu, or every 15 minutes with a trigger.

Everything runs inside the user's own Google account. All sample data is fictional.

![Output on fictional emails](screenshot.png)

![The script running in a real Google Sheet (fictional sample data)](../media/real-sheet-requests-left.png)

## Try it in 5 minutes (no Gmail data needed)

1. Create a new Google Sheet (<https://sheets.new>).
2. **Extensions → Apps Script.**
3. Replace the contents of `Code.gs` with this folder's `Code.gs`.
4. Click **+ → Script**, name it `SampleData`, and paste `SampleData.gs`.
5. Save (Ctrl+S). Go back to the sheet and reload the page.
6. A new menu **Meeting Inbox** appears. Choose **Load fictional sample data (no Gmail)**.
7. Google asks for permission the first time (it's your own script). Approve it.
8. You get a **Requests** sheet with 6 fictional threads and a **Summary** sheet. Take your screenshot here.

## Use it with real Gmail

1. In Gmail, create a label `meeting-requests` and put a few test emails under it
   (for example, send yourself 2 or 3 meeting requests from a second account).
2. In the sheet: **Meeting Inbox → Sync from Gmail now.**
3. **Meeting Inbox → Draft follow-ups** creates drafts for threads waiting more than 3 days. Check Gmail's Drafts folder.
4. **Meeting Inbox → Run automatically every 15 minutes** installs a time trigger.

Change the label, the follow-up delay or the sheet names in `CONFIG` at the top of `Code.gs`.

## How the code is organised

| Part of `Code.gs` | What it does |
|---|---|
| `CONFIG`, `HEADERS` | Settings and column names. |
| `onOpen()` | Adds the **Meeting Inbox** menu. |
| `syncMeetingRequests()` | Searches Gmail, turns each thread into a record, writes it to the sheet. |
| `threadToRecord()` | The core logic: sender, company from email domain, topic without `Re:`/`Fwd:`, proposed times, status. |
| `extractProposedTimes()` | Finds phrases like *Tuesday 16 Dec at 14:00*, *Wed, Dec 17, 3pm* or *Friday 2:30pm*. |
| `upsertRows()` | Update-or-insert by thread ID. This is what prevents duplicates. |
| `createFollowUpDrafts()` | Drafts a polite follow-up after X quiet days, once per thread. |
| `refreshSummary()` | Counts per status on the **Summary** sheet. |

`SampleData.gs` holds the fictional emails and wraps them so they look like Gmail threads to the same code.

## Tested

`node tests/run-local.js` runs both `.gs` files in Node with fake Gmail and Sheets objects. **26 checks pass**:
statuses, company detection, time extraction, `Re:` removal, no duplicates on a second run, one follow-up draft
per thread, a new reply updating the same row, and the summary counts. The result is saved to
`tests/output-requests.csv` and `tests/output-summary.csv`.

**Also run in a real Google Sheet (14 Dec 2026):** the fictional sample loaded 6 rows with the expected statuses and 2 follow-up marks, and a second run gave *0 new, 6 updated*, so no duplicates. Screenshots of that real sheet are in [`../media/`](../media/) (`real-sheet-*.png`). **Real Gmail sync (14 Dec 2026):** 3 test emails under the `meeting-requests` label gave *3 new rows* with the proposed times picked out correctly and working Gmail links; a second sync gave *0 new, 3 updated*. This test found one bug, now fixed: a first email saying "Tuesday works for me" was marked *Confirmed*; only a reply can confirm now. Follow-up drafts on real Gmail threads are not tested yet (they need a thread that's been quiet for 3 days).

## Known limits (good talking points with a client)

- Time extraction covers common English formats. Free-text like "sometime next week" is left out on purpose.
- A client version could add Calendar events on confirmation, Gemini or another AI model for messy emails, and a daily digest email.
