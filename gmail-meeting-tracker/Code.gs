/**
 * Meeting Request Tracker: Gmail -> Google Sheets (portfolio demo)
 *
 * What it does
 *  1. Finds meeting-request emails in Gmail (by a label or search you choose).
 *  2. Logs one row per email thread in the "Requests" sheet: who, topic, proposed times, status.
 *  3. Never creates duplicates: each row is keyed by the Gmail thread ID, so replies update the same row.
 *  4. Drafts (never sends) a polite follow-up when you replied and heard nothing back for X days.
 *  5. Keeps a small "Summary" sheet with counts per status.
 *
 * Try it without Gmail first: menu "Meeting Inbox" > "Load fictional sample data".
 */

const CONFIG = {
  GMAIL_QUERY: 'label:meeting-requests newer_than:60d', // which emails to read
  SHEET_NAME: 'Requests',
  SUMMARY_SHEET: 'Summary',
  FOLLOW_UP_AFTER_DAYS: 3,
  MAX_THREADS: 100,
};

const HEADERS = [
  'Thread ID', 'Requester', 'Email', 'Company', 'Topic', 'Proposed times',
  'First received', 'Last message', 'Messages', 'Status', 'Follow-up drafted', 'Thread link',
];
const COL = Object.fromEntries(HEADERS.map((h, i) => [h, i])); // column name -> index

// ---------- Menu ----------

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Meeting Inbox')
    .addItem('Sync from Gmail now', 'syncMeetingRequests')
    .addItem('Draft follow-ups (does not send)', 'createFollowUpDrafts')
    .addSeparator()
    .addItem('Load fictional sample data (no Gmail)', 'loadFictionalSample')
    .addItem('Run automatically every 15 minutes', 'installTrigger')
    .addToUi();
}

// ---------- Main jobs ----------

function syncMeetingRequests() {
  const me = Session.getEffectiveUser().getEmail();
  const threads = GmailApp.search(CONFIG.GMAIL_QUERY, 0, CONFIG.MAX_THREADS);
  const records = threads.map((t) => threadToRecord(t, me));
  const result = upsertRows(records);
  refreshSummary();
  console.log(`Sync done: ${result.added} new, ${result.updated} updated.`);
  return result;
}

function createFollowUpDrafts() {
  const sheet = getSheet(CONFIG.SHEET_NAME);
  const rows = readRows(sheet);
  const now = nowDate();
  let drafted = 0;

  rows.forEach((row, i) => {
    const waiting = row[COL['Status']] === 'Waiting on them';
    const alreadyDrafted = row[COL['Follow-up drafted']] !== '';
    const daysQuiet = (now - new Date(row[COL['Last message']])) / 86400000;
    if (!waiting || alreadyDrafted || daysQuiet < CONFIG.FOLLOW_UP_AFTER_DAYS) return;

    const firstName = String(row[COL['Requester']]).split(' ')[0] || 'there';
    const body =
      `Hi ${firstName},\n\nJust following up on "${row[COL['Topic']]}". ` +
      `Do any of the times I suggested work for you? Happy to propose others.\n\nBest regards`;

    const id = String(row[COL['Thread ID']]);
    if (id.startsWith('demo-')) {
      // Fictional sample row: there is no real Gmail thread, so only mark it.
      sheet.getRange(i + 2, COL['Follow-up drafted'] + 1).setValue('Would draft (demo)');
    } else {
      const thread = GmailApp.getThreadById(id);
      if (!thread) return;
      thread.createDraftReply(body); // a draft in your Gmail, never sent automatically
      sheet.getRange(i + 2, COL['Follow-up drafted'] + 1).setValue(now);
    }
    drafted++;
  });

  refreshSummary();
  console.log(`Follow-up drafts created: ${drafted}`);
  return drafted;
}

function installTrigger() {
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'syncMeetingRequests')
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('syncMeetingRequests').timeBased().everyMinutes(15).create();
}

// ---------- Turning a Gmail thread into a row ----------

function threadToRecord(thread, me) {
  const messages = thread.getMessages();
  const first = messages[0];
  const last = messages[messages.length - 1];
  const sender = parseFrom(first.getFrom());
  const lastFromMe = parseFrom(last.getFrom()).email.toLowerCase() === String(me).toLowerCase();

  const theirText = messages
    .filter((m) => parseFrom(m.getFrom()).email.toLowerCase() !== String(me).toLowerCase())
    .map((m) => m.getPlainBody())
    .join('\n');

  let status;
  if (lastFromMe) status = 'Waiting on them';
  // Only a reply can confirm. A first email saying "Tuesday works for me" is still a new request.
  else if (messages.length > 1 && /\b(confirmed|works for me|see you (then|on))\b/i.test(last.getPlainBody())) status = 'Confirmed';
  else if (messages.length === 1) status = 'New';
  else status = 'Needs reply';

  return {
    'Thread ID': thread.getId(),
    'Requester': sender.name,
    'Email': sender.email,
    'Company': companyFromEmail(sender.email),
    'Topic': first.getSubject().replace(/^((re|fwd?|aw|wg):\s*)+/i, ''),
    'Proposed times': extractProposedTimes(theirText).join('; '),
    'First received': first.getDate(),
    'Last message': last.getDate(),
    'Messages': messages.length,
    'Status': status,
    'Thread link': thread.getPermalink(),
  };
}

/** "Ana Novak <ana@firm.example>" -> { name: "Ana Novak", email: "ana@firm.example" } */
function parseFrom(from) {
  const m = String(from).match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  if (m) return { name: m[1].trim() || m[2], email: m[2].trim() };
  return { name: String(from).trim(), email: String(from).trim() };
}

function companyFromEmail(email) {
  const domain = String(email).split('@')[1] || '';
  const name = domain.split('.')[0];
  const freeMail = ['gmail', 'outlook', 'hotmail', 'yahoo', 'icloud', 'gmx'];
  if (!name || freeMail.includes(name.toLowerCase())) return '';
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/**
 * Finds phrases like "Tuesday 16 Dec at 14:00", "Thu, Dec 18, 10am" or "Friday 2:30pm".
 * Simple on purpose: it covers the common English formats, not every way people write dates.
 */
function extractProposedTimes(text) {
  const day = '(?:Mon|Tues?|Wed(?:nes)?|Thu(?:rs)?|Fri|Sat(?:ur)?|Sun)(?:day)?';
  const month = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*';
  const date = `(?:\\d{1,2}(?:st|nd|rd|th)?\\.?\\s+${month}|${month}\\s+\\d{1,2}(?:st|nd|rd|th)?)`;
  const time = '\\d{1,2}(?::\\d{2})?\\s?(?:am|pm)|\\d{1,2}:\\d{2}';
  const re = new RegExp(`\\b${day},?\\s+(?:${date},?\\s+)?(?:at\\s+|from\\s+)?(?:${time})`, 'gi');
  const found = String(text).match(re) || [];
  return [...new Set(found.map((s) => s.replace(/\s+/g, ' ').trim()))];
}

// ---------- Writing to the sheet without duplicates ----------

function upsertRows(records) {
  const sheet = getSheet(CONFIG.SHEET_NAME);
  const rows = readRows(sheet);
  const rowById = new Map(rows.map((r, i) => [r[COL['Thread ID']], i]));
  let added = 0;
  let updated = 0;

  records.forEach((rec) => {
    const values = HEADERS.map((h) => (rec[h] !== undefined ? rec[h] : ''));
    if (rowById.has(rec['Thread ID'])) {
      const i = rowById.get(rec['Thread ID']);
      values[COL['Follow-up drafted']] = rows[i][COL['Follow-up drafted']]; // keep what was there
      rows[i] = values;
      updated++;
    } else {
      rowById.set(rec['Thread ID'], rows.length);
      rows.push(values);
      added++;
    }
  });

  if (rows.length) {
    sheet.getRange(2, 1, rows.length, HEADERS.length).setValues(rows);
    sheet.autoResizeColumns(1, HEADERS.length); // fit column widths to the text
  }
  return { added, updated };
}

function refreshSummary() {
  const rows = readRows(getSheet(CONFIG.SHEET_NAME));
  const statuses = ['New', 'Needs reply', 'Waiting on them', 'Confirmed'];
  const counts = statuses.map((s) => [s, rows.filter((r) => r[COL['Status']] === s).length]);
  const drafted = rows.filter((r) => r[COL['Follow-up drafted']] !== '').length;

  const sheet = getSheet(CONFIG.SUMMARY_SHEET, ['Status', 'Count']);
  sheet.getRange(2, 1, 7, 2).clearContent();
  const out = counts.concat([['Total requests', rows.length], ['Follow-ups drafted', drafted], ['Last updated', nowDate()]]);
  sheet.getRange(2, 1, out.length, 2).setValues(out);
}

// ---------- Small helpers ----------

function getSheet(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    const h = headers || HEADERS;
    sheet.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function readRows(sheet) {
  const n = sheet.getLastRow() - 1;
  return n > 0 ? sheet.getRange(2, 1, n, HEADERS.length).getValues() : [];
}

/** Wrapped so tests can pretend it is a fixed date. */
function nowDate() {
  return new Date();
}
