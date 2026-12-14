/**
 * Fictional sample data, so the tracker can be shown without touching a real inbox.
 * Every name, company and address here is made up (example.com / .example domains).
 */

const SAMPLE_ME = 'you@example.com';

function sampleThreads() {
  const ago = (days, hour) => {
    const d = nowDate();
    d.setDate(d.getDate() - days);
    d.setHours(hour, 0, 0, 0);
    return d;
  };
  return [
    {
      id: 'demo-001', subject: 'Quarterly review with Brightline',
      messages: [
        { from: 'Ana Kovač <ana.kovac@brightline.example>', date: ago(6, 9),
          body: 'Hi, could we do the quarterly review next week? I can do Tuesday 16 Dec at 14:00 or Thursday 18 Dec at 10:00.' },
        { from: SAMPLE_ME, date: ago(5, 11),
          body: 'Thanks Ana, let me check with the team and come back to you.' },
      ],
    },
    {
      id: 'demo-002', subject: 'Intro call: warehouse software',
      messages: [
        { from: 'Tom Becker <tom@kranich-logistik.example>', date: ago(1, 16),
          body: 'Hello, we would like a 30 minute intro call. Would Wed, Dec 17, 3pm work? Otherwise Friday 2:30pm.' },
      ],
    },
    {
      id: 'demo-003', subject: 'Re: Office move planning',
      messages: [
        { from: 'Sara Lindqvist <sara@nordpine.example>', date: ago(4, 10),
          body: 'Can we meet about the office move? Monday 15 Dec at 9:30 suits me.' },
        { from: SAMPLE_ME, date: ago(4, 12), body: 'Monday 15 Dec at 9:30 is fine for me.' },
        { from: 'Sara Lindqvist <sara@nordpine.example>', date: ago(3, 8),
          body: 'Great, confirmed. See you then!' },
      ],
    },
    {
      id: 'demo-004', subject: 'Supplier contract renewal',
      messages: [
        { from: 'Marco Rossi <marco.rossi@gmail.com>', date: ago(2, 13),
          body: 'Hi, our contract ends in January. Could we talk on Thursday 18 Dec at 11am?' },
        { from: SAMPLE_ME, date: ago(2, 15), body: 'Hi Marco, Thursday is tight. Could you do Friday instead?' },
        { from: 'Marco Rossi <marco.rossi@gmail.com>', date: ago(0, 9),
          body: 'Friday 19 Dec at 10:00 or 13:00 would both work for me.' },
      ],
    },
    {
      id: 'demo-005', subject: 'Fwd: Training session for new staff',
      messages: [
        { from: 'Lena Horvat <lena@petra-hotels.example>', date: ago(8, 14),
          body: 'Forwarding this from our HR team. They would like a training session, maybe Tue 23 Dec at 10am?' },
        { from: SAMPLE_ME, date: ago(7, 9),
          body: 'Hi Lena, happy to help. Tue 23 Dec at 10am works, or Monday 22 Dec at 14:00.' },
      ],
    },
    {
      id: 'demo-006', subject: 'Budget planning 2027',
      messages: [
        { from: 'Ana Kovač <ana.kovac@brightline.example>', date: ago(0, 8),
          body: 'One more thing: can we also plan the 2027 budget? Any time on Wednesday 17 Dec from 13:00 works.' },
      ],
    },
  ];
}

/** Wraps a sample thread so it looks like a GmailThread to threadToRecord(). */
function fakeThread(t) {
  return {
    getId: () => t.id,
    getPermalink: () => '(fictional, no Gmail link)',
    getMessages: () => t.messages.map((m) => ({
      getFrom: () => m.from,
      getDate: () => m.date,
      getPlainBody: () => m.body,
      getSubject: () => t.subject,
    })),
  };
}

function loadFictionalSample() {
  const records = sampleThreads().map((t) => threadToRecord(fakeThread(t), SAMPLE_ME));
  const result = upsertRows(records);
  createFollowUpDrafts();
  refreshSummary();
  console.log(`Sample loaded: ${result.added} new, ${result.updated} updated.`);
  return result;
}
