// Local test: runs Code.gs + SampleData.gs in Node with fake Gmail and Sheets objects.
// No Google account needed.  Run with:  node tests/run-local.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

// ---- Fake Google Sheets (just enough of the API that Code.gs uses) ----
function makeSheet(name) {
  const cells = []; // 2D array, index 0 = sheet row 1
  return {
    name, cells,
    getLastRow: () => cells.length,
    setFrozenRows: () => {},
    autoResizeColumns: () => {},
    getRange(row, col, numRows = 1, numCols = 1) {
      const range = {
        getValues: () => Array.from({ length: numRows }, (_, r) =>
          Array.from({ length: numCols }, (_, c) => ((cells[row - 1 + r] || [])[col - 1 + c] ?? ''))),
        setValues(values) {
          values.forEach((v, r) => v.forEach((val, c) => {
            while (cells.length < row + r) cells.push([]);
            cells[row - 1 + r][col - 1 + c] = val;
          }));
          return range;
        },
        setValue: (v) => range.setValues([[v]]),
        clearContent() {
          for (let r = 0; r < numRows; r++) for (let c = 0; c < numCols; c++)
            if (cells[row - 1 + r]) cells[row - 1 + r][col - 1 + c] = '';
          while (cells.length && cells[cells.length - 1].every((v) => v === '')) cells.pop();
          return range;
        },
        setFontWeight: () => range,
      };
      return range;
    },
  };
}
const sheets = {};
const SpreadsheetApp = {
  getActiveSpreadsheet: () => ({
    getSheetByName: (n) => sheets[n] || null,
    insertSheet: (n) => (sheets[n] = makeSheet(n)),
  }),
};

// ---- Fake Gmail ----
const drafts = [];
let gmailThreads = [];
const GmailApp = {
  search: () => gmailThreads,
  getThreadById: (id) => gmailThreads.find((t) => t.getId() === id) || null,
};
const Session = { getEffectiveUser: () => ({ getEmail: () => 'you@example.com' }) };

// ---- Load the two script files into one sandbox, with "today" fixed ----
const ctx = vm.createContext({ SpreadsheetApp, GmailApp, Session, console: { log: () => {} } });
const code = ['Code.gs', 'SampleData.gs']
  .map((f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('\n');
vm.runInContext(code + '\n;nowDate = () => new Date("2026-12-13T12:00:00");', ctx);
const run = (expr) => vm.runInContext(expr, ctx);
const rowsOf = (name) => sheets[name].cells.slice(1);
const HEADERS = run('HEADERS');
const col = (h) => HEADERS.indexOf(h);
let checks = 0;
const isDate = (v) => Object.prototype.toString.call(v) === '[object Date]'; // works across the sandbox
const eq = (a, b, msg) => { assert.deepStrictEqual(a, b, msg); checks++; };

// 1) Fictional sample, no Gmail
let r = run('loadFictionalSample()');
eq(r.added, 6);
let rows = rowsOf('Requests');
eq(rows.length, 6);
const byId = Object.fromEntries(rows.map((x) => [x[0], x]));
eq(byId['demo-001'][col('Status')], 'Waiting on them');
eq(byId['demo-002'][col('Status')], 'New');
eq(byId['demo-003'][col('Status')], 'Confirmed');
eq(byId['demo-004'][col('Status')], 'Needs reply');
eq(byId['demo-004'][col('Company')], ''); // gmail.com = no company
eq(byId['demo-002'][col('Company')], 'Kranich-logistik');
eq(byId['demo-001'][col('Proposed times')], 'Tuesday 16 Dec at 14:00; Thursday 18 Dec at 10:00');
eq(byId['demo-002'][col('Proposed times')], 'Wed, Dec 17, 3pm; Friday 2:30pm');
eq(byId['demo-003'][col('Topic')], 'Office move planning'); // "Re:" removed
eq(byId['demo-001'][col('Follow-up drafted')], 'Would draft (demo)'); // 5 days quiet
eq(byId['demo-005'][col('Follow-up drafted')], 'Would draft (demo)'); // 7 days quiet
eq(byId['demo-002'][col('Follow-up drafted')], '');

// 2) Loading again must not duplicate anything
r = run('loadFictionalSample()');
eq([r.added, r.updated], [0, 6]);
eq(rowsOf('Requests').length, 6);

// 3) The "real Gmail" path, using fake threads
const fake = (id, subject, msgs) => ({
  getId: () => id,
  getPermalink: () => `https://mail.google.com/mail/#all/${id}`,
  getMessages: () => msgs.map((m) => ({
    getFrom: () => m[0], getDate: () => new Date(m[1]), getPlainBody: () => m[2], getSubject: () => subject,
  })),
  createDraftReply: (body) => drafts.push({ id, body }),
});
const iva1 = ['Iva Zupan <iva@solvia.example>', '2026-12-08T09:00', 'Could we meet Monday 15 Dec at 10:00?'];
const me1 = ['you@example.com', '2026-12-08T10:00', 'Let me check and get back to you.'];
gmailThreads = [fake('t-100', 'Demo call', [iva1, me1])];
r = run('syncMeetingRequests()');
eq(r.added, 1);
run('createFollowUpDrafts()');
run('createFollowUpDrafts()'); // a second run must not draft again
eq(drafts.length, 1);
eq(drafts[0].body.startsWith('Hi Iva,'), true);

// A reply arrives: the same row is updated, no new row
const iva2 = ['Iva Zupan <iva@solvia.example>', '2026-12-13T08:00', 'Monday works for me, see you then.'];
gmailThreads = [fake('t-100', 'Demo call', [iva1, me1, iva2])];
r = run('syncMeetingRequests()');
eq([r.added, r.updated], [0, 1]);
rows = rowsOf('Requests');
eq(rows.length, 7);
const iva = rows.find((x) => x[0] === 't-100');
eq(iva[col('Status')], 'Confirmed');
eq(isDate(iva[col('Follow-up drafted')]), true); // kept after the update

// A first email that says "works for me" is a new request, not a confirmation (found in the real Gmail test)
gmailThreads = [fake('t-100', 'Demo call', [iva1, me1, iva2]),
  fake('t-200', 'Intro call', [['Bo Lin <bo@lumen.example>', '2026-12-13T09:00', 'Tuesday 16 Dec at 14:00 works for me.']])];
run('syncMeetingRequests()');
eq(rowsOf('Requests').find((x) => x[0] === 't-200')[col('Status')], 'New');

// Summary sheet
const summary = Object.fromEntries(rowsOf('Summary'));
eq(summary['Total requests'], 8);
eq(summary['Confirmed'], 2);

console.log(`All ${checks} checks passed.`);

// Save both sheets as CSV so you can look at the result
const fmt = (v) => (isDate(v) ? v.toISOString().slice(0, 16).replace('T', ' ') : String(v));
const toCsv = (cells) => cells.map((row) => row.map((v) => `"${fmt(v).replace(/"/g, '""')}"`).join(',')).join('\n') + '\n';
fs.writeFileSync(path.join(__dirname, 'output-requests.csv'), toCsv(sheets['Requests'].cells));
fs.writeFileSync(path.join(__dirname, 'output-summary.csv'), toCsv(sheets['Summary'].cells));
console.log('Wrote tests/output-requests.csv and tests/output-summary.csv');
