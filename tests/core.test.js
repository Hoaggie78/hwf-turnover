const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/Core.js');
const S = require('../src/Sample.js');

const TODAY = '2026-12-03';
const stays = () => C.collectStays(S.SAMPLE_PROPERTIES, S.sampleFeeds(TODAY), S.sampleDirect(TODAY));

test('reads iCal the way Airbnb and VRBO write it (folded lines, all-day dates, escapes)', () => {
  const ics = 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20261205\r\nDTEND;VALUE=DATE:20261208\r\nSUMMARY:Reserved - Smith\\, J\r\n and family\r\nUID:x1\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nDTSTART:20261210T150000Z\r\nSUMMARY:One night\r\nEND:VEVENT\r\nEND:VCALENDAR';
  assert.deepEqual(C.parseIcs(ics), [
    { start: '2026-12-05', end: '2026-12-08', summary: 'Reserved - Smith, Jand family', uid: 'x1' },
    { start: '2026-12-10', end: '2026-12-11', summary: 'One night', uid: '' },
  ]);
});

test('merges calendars and direct bookings; blocked dates are not stays', () => {
  const res = stays();
  assert.deepEqual(res.problems, []);
  const cottage = res.stays.filter((s) => s.property === 'Redwood Hollow Cottage');
  assert.deepEqual(cottage.map((s) => [s.start, s.end, s.label]), [
    ['2026-12-01', '2026-12-03', 'Guest (Airbnb)'],
    ['2026-12-03', '2026-12-06', 'Guest (Airbnb)'],
    ['2026-12-06', '2026-12-08', 'Jordan (VRBO)'],
    ['2026-12-12', '2026-12-15', 'Guest (Airbnb)'],
  ]);
  assert.equal(res.stays.filter((s) => s.property === 'Bay View Studio').length, 2);
});

test('turnovers: check-out days, back-to-back flagged, next arrival and cleaning window', () => {
  const list = C.turnovers(stays().stays, S.SAMPLE_PROPERTIES, TODAY, 30);
  assert.deepEqual(list.map((t) => [t.date, t.property, t.backToBack]), [
    ['2026-12-03', 'Redwood Hollow Cottage', true],
    ['2026-12-04', 'Bay View Studio', false],
    ['2026-12-06', 'Redwood Hollow Cottage', true],
    ['2026-12-09', 'Bay View Studio', false],
    ['2026-12-08', 'Redwood Hollow Cottage', false],
    ['2026-12-15', 'Redwood Hollow Cottage', false],
  ].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : 1)));
  const first = list[0];
  assert.equal(first.window, 'Between 11 am and 3 pm');
  assert.equal(first.next, 'Guest (Airbnb), same day');
  const studio = list.find((t) => t.property === 'Bay View Studio');
  assert.equal(studio.next, 'Lee (direct), Monday 2026-12-07');
  assert.equal(studio.window, 'Any time after 10 am');
  assert.equal(list[list.length - 1].next, 'Nobody booked yet');
});

test('cleaner email: today, tomorrow and later this week, back-to-backs called out', () => {
  const list = C.turnovers(stays().stays, S.SAMPLE_PROPERTIES, TODAY, 30);
  const mails = C.cleanerEmails(list, TODAY, 'Sample Rentals');
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, 'rosa@example.com');
  assert.equal(mails[0].subject, '2 turnovers today/tomorrow (1 back-to-back)');
  assert.match(mails[0].body, /^Hi Rosa,\n\nComing up:\n• TODAY: Redwood Hollow Cottage\. BACK-TO-BACK: between 11 am and 3 pm\. Extra towels/);
  assert.match(mails[0].body, /• TOMORROW: Bay View Studio\. Any time after 10 am/);
  assert.match(mails[0].body, /Later this week:\n• Sunday 2026-12-06: Redwood Hollow Cottage/);
  assert.doesNotMatch(mails[0].body, /2026-12-15/, 'only the next 7 days');
});

test('double bookings, bad links and unreadable calendars are reported', () => {
  const props = S.SAMPLE_PROPERTIES.concat([['Loft', 'http://insecure.example.com/cal.ics', 'https://example.com/missing.ics', '', '', '', '', '', '']]);
  const direct = S.sampleDirect(TODAY).concat([['Bay View Studio', 'Oops', '2026-12-06', '2026-12-08'], ['Nowhere', 'X', '2026-12-05', '2026-12-07'], ['Loft', 'Y', '2026-12-07', '2026-12-05']]);
  const p = C.collectStays(props, S.sampleFeeds(TODAY), direct).problems.join('\n');
  assert.match(p, /Loft: a calendar link must start with https:\/\//);
  assert.match(p, /Loft: couldn't read Calendar calendar/);
  assert.match(p, /"Nowhere" isn't on the Properties tab/);
  assert.match(p, /needs an Arrives date before the Leaves date/);
  assert.match(p, /Bay View Studio: Lee \(direct\) .* overlaps Oops \(direct\).*Possible double booking!|Bay View Studio: Oops \(direct\) .* overlaps Lee \(direct\).*Possible double booking!/);
});

test('the same stay on two synced calendars counts once', () => {
  const t = S.sampleFeeds(TODAY)[S.SAMPLE_AIRBNB_URL];
  const props = [['Cabin', 'https://a.example/x.ics', 'https://b.example/y.ics', '', '', '', '', '', '']];
  assert.equal(C.collectStays(props, { 'https://a.example/x.ics': t, 'https://b.example/y.ics': t }, []).stays.length, 3);
});
