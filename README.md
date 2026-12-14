# Automation portfolio

Small, working demos of the kind of work I take on as a freelancer: **Chrome extensions**, **Google Workspace / Apps Script automation**, and scripts that move data between inboxes, spreadsheets and APIs.

Every demo uses **fictional data**, has its own README with setup steps, and comes with automated tests you can run yourself.

| Demo | What it shows | Stack | Tests |
|---|---|---|---|
| [**Seller Margin Panel**](seller-margin-panel/) | Chrome side panel that reads a product page and shows fees, profit, margin, ROI, break-even price and max buy cost. Saves history and exports CSV. | JavaScript, Manifest V3, Side Panel API, `chrome.storage` | 11 checks (`node seller-margin-panel/tests/test.js`) |
| [**Meeting Request Tracker**](gmail-meeting-tracker/) | Logs meeting-request emails from Gmail into Google Sheets, one row per thread (no duplicates), works out the status and drafts follow-ups after 3 quiet days. Never sends on its own. | Google Apps Script, Gmail + Sheets services | 26 checks (`node gmail-meeting-tracker/tests/run-local.js`) |

## Seller Margin Panel (Chrome extension)

**Try it without installing anything:** [live preview](https://kastraya.github.io/automation-portfolio/seller-margin-panel/preview.html)

<img src="media/extension-demo.gif" alt="Typing a buy cost and target ROI updates profit, margin and ROI, then saving to history" width="360">

![Side panel next to a fictional product page](media/extension-us.png)

- Reads title, price, ASIN and category from the page, including `$34.99`, `24,99 €` and `£1,299.00` formats.
- Pure calculation module (`calc.js`) kept separate from browser code, so it is easy to test and to swap the placeholder fee tables for a real fee API.
- Loaded unpacked and checked in Chrome: both demo pages read correctly, inputs survive a reload, CSV export works.

## Meeting Request Tracker (Gmail → Google Sheets)

![Tracker output on fictional emails, with a status summary](media/tracker-output.png)

Running in a real Google Sheet with the fictional sample data:

![Requests sheet in Google Sheets](media/real-sheet-requests-left.png)

- Rows are keyed by Gmail thread ID, so a second sync updates rows instead of duplicating them.
- Status is worked out automatically: *New*, *Needs reply*, *Waiting on them*, *Confirmed*.
- Pulls proposed times out of the email text (*Tuesday 16 Dec at 14:00*, *Wed, Dec 17, 3pm*).
- Follow-ups are created as **Gmail drafts**, so a person always approves what goes out.
- Also tested against real Gmail test threads; that run found and fixed one status bug (details in the demo's README).

## How I work

- Fixed-price first milestone, so you can judge the work before committing to more.
- Short written updates in plain English, and a build you can test yourself at each step.
- You get the full source code, a README and the tests.
- Nothing runs on your live accounts until you approve it; I test on sample data first.

Have a similar task? Contact me through the freelance platform where you found this link.
