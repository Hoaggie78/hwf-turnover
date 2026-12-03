/**
 * Turnover Calendar: reads booking calendars (the iCal links Airbnb, VRBO, Booking.com and others export),
 * merges them per property, and works out every turnover: the day a guest leaves, whether the next guest
 * arrives the same day, and what each cleaner needs to know. Pure functions, unit-tested in Node.
 */

var PROPERTY_HEADERS = ['Property', 'Calendar link 1', 'Calendar link 2', 'Calendar link 3', 'Cleaner', 'Cleaner email', 'Check-out time', 'Check-in time', 'Notes for the cleaner'];
var DIRECT_HEADERS = ['Property', 'Guest or note', 'Arrives', 'Leaves'];
var TURN_HEADERS = ['Date', 'Weekday', 'Property', 'Guest leaving', 'Next guest arrives', 'Back-to-back?', 'Cleaner', 'Window'];
var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function pad(n) { return ('0' + n).slice(-2); }
function key(s) { return String(s || '').trim().toLowerCase(); }

function normalizeDate(value) {
  if (Object.prototype.toString.call(value) === '[object Date]') return value.getFullYear() + '-' + pad(value.getMonth() + 1) + '-' + pad(value.getDate());
  var s = String(value || '').trim();
  var m = s.match(/^(\d{4})-?(\d{2})-?(\d{2})/);
  if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m) return (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + pad(m[1]) + '-' + pad(m[2]);
  return '';
}

function addDays(date, n) {
  var p = date.split('-').map(Number);
  var d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
  return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
}

function weekday(date) {
  var p = date.split('-').map(Number);
  return DAYS[new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay()];
}

/**
 * Reads an iCal (.ics) file: unfolds wrapped lines and returns [{start, end, summary, uid}] with dates as YYYY-MM-DD.
 * Booking calendars use all-day dates where DTEND is the check-out day.
 */
function parseIcs(text) {
  var lines = String(text || '').replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
  var events = [], ev = null;
  lines.forEach(function (line) {
    if (/^BEGIN:VEVENT/.test(line)) ev = {};
    else if (/^END:VEVENT/.test(line)) { if (ev && ev.start) events.push({ start: ev.start, end: ev.end || addDays(ev.start, 1), summary: ev.summary || '', uid: ev.uid || '' }); ev = null; }
    else if (ev) {
      var m = line.match(/^([A-Z-]+)(;[^:]*)?:(.*)$/);
      if (!m) return;
      var v = m[3].replace(/\\,/g, ',').replace(/\\n/g, ' ').replace(/\\;/g, ';').trim();
      if (m[1] === 'DTSTART') ev.start = normalizeDate(v);
      if (m[1] === 'DTEND') ev.end = normalizeDate(v);
      if (m[1] === 'SUMMARY') ev.summary = v;
      if (m[1] === 'UID') ev.uid = v;
    }
  });
  return events;
}

/** Blocks the owner set ("Not available", "Blocked") aren't guest stays, so they don't make turnovers. */
function isBlock(summary) {
  return /not available|blocked|unavailable|closed/i.test(String(summary || ''));
}

/** "Reserved", "Airbnb (Not available)", "Reserved - Pat" → a short label for the cleaner's list. */
function guestLabel(ev, source) {
  var s = String(ev.summary || '').replace(/^reserved\s*[-:]?\s*/i, '').trim();
  return (s && !/^reserved$/i.test(ev.summary) ? s : 'Guest') + (source ? ' (' + source + ')' : '');
}

function sourceOf(url) {
  var u = String(url || '').toLowerCase();
  if (/airbnb/.test(u)) return 'Airbnb';
  if (/vrbo|homeaway/.test(u)) return 'VRBO';
  if (/booking\.com/.test(u)) return 'Booking.com';
  if (/hipcamp/.test(u)) return 'Hipcamp';
  return 'Calendar';
}

/**
 * Stays for every property: from fetched calendars ({url: icsText}) and the Direct bookings tab.
 * Returns {stays: [{property, start, end, label}], problems}
 */
function collectStays(propertyRows, feeds, directRows) {
  var stays = [], problems = [];
  var props = {};
  (propertyRows || []).forEach(function (r) {
    var name = String(r[0] || '').trim();
    if (!name) return;
    props[key(name)] = name;
    [r[1], r[2], r[3]].forEach(function (url) {
      url = String(url || '').trim();
      if (!url) return;
      if (!/^https:\/\//i.test(url)) { problems.push(name + ': a calendar link must start with https:// (got "' + url.slice(0, 40) + '").'); return; }
      var text = feeds[url];
      if (text === undefined || text === null) { problems.push(name + ': couldn\'t read ' + sourceOf(url) + ' calendar. Check the link, then Refresh.'); return; }
      parseIcs(text).forEach(function (ev) {
        if (isBlock(ev.summary) || !(ev.end > ev.start)) return;
        stays.push({ property: name, start: ev.start, end: ev.end, label: guestLabel(ev, sourceOf(url)) });
      });
    });
  });
  (directRows || []).forEach(function (r, i) {
    if (!String(r[0] || '').trim()) return;
    var name = props[key(r[0])];
    if (!name) { problems.push('Direct bookings row ' + (i + 2) + ': "' + r[0] + '" isn\'t on the Properties tab.'); return; }
    var a = normalizeDate(r[2]), l = normalizeDate(r[3]);
    if (!a || !l || !(l > a)) { problems.push('Direct bookings row ' + (i + 2) + ': needs an Arrives date before the Leaves date.'); return; }
    stays.push({ property: name, start: a, end: l, label: String(r[1] || 'Guest') + ' (direct)' });
  });
  // The same stay can appear on two linked calendars (a platform syncing another): keep one.
  var seen = {};
  stays = stays.filter(function (s) { var k = key(s.property) + '|' + s.start + '|' + s.end; if (seen[k]) return false; seen[k] = 1; return true; });
  stays.sort(function (a, b) { return a.property < b.property ? -1 : a.property > b.property ? 1 : a.start < b.start ? -1 : 1; });
  // Overlapping stays at one property usually mean a double booking: say so.
  for (var i = 1; i < stays.length; i++) {
    if (stays[i].property === stays[i - 1].property && stays[i].start < stays[i - 1].end) {
      problems.push(stays[i].property + ': ' + stays[i - 1].label + ' (' + stays[i - 1].start + ' to ' + stays[i - 1].end + ') overlaps ' + stays[i].label + ' (' + stays[i].start + ' to ' + stays[i].end + '). Possible double booking!');
    }
  }
  return { stays: stays, problems: problems };
}

/**
 * Turnovers from today for `days` days: one per stay's check-out day, with the next arrival.
 * Returns [{date, property, leaving, next, backToBack, cleaner, email, window, notes}]
 */
function turnovers(stays, propertyRows, today, days) {
  var info = {};
  (propertyRows || []).forEach(function (r) { if (r[0]) info[key(r[0])] = { cleaner: String(r[4] || ''), email: String(r[5] || ''), out: String(r[6] || ''), in: String(r[7] || ''), notes: String(r[8] || '') }; });
  var until = addDays(today, days || 30);
  var out = [];
  stays.forEach(function (s, i) {
    if (s.end < today || s.end > until) return;
    var next = stays.filter(function (n) { return n.property === s.property && n.start >= s.end; }).sort(function (a, b) { return a.start < b.start ? -1 : 1; })[0];
    var p = info[key(s.property)] || {};
    var b2b = !!(next && next.start === s.end);
    out.push({
      date: s.end, property: s.property, leaving: s.label,
      next: next ? next.label + ', ' + (next.start === s.end ? 'same day' : weekday(next.start) + ' ' + next.start) : 'Nobody booked yet',
      backToBack: b2b, cleaner: p.cleaner || '', email: p.email || '',
      window: b2b ? 'Between ' + (p.out || 'check-out') + ' and ' + (p.in || 'check-in') : 'Any time after ' + (p.out || 'check-out'),
      notes: p.notes || '',
    });
  });
  return out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.property < b.property ? -1 : 1; });
}

function turnRows(list) {
  return list.map(function (t) { return [t.date, weekday(t.date), t.property, t.leaving, t.next, t.backToBack ? 'YES' : '', t.cleaner, t.window]; });
}

/** One email per cleaner with today's and tomorrow's turnovers (and the week ahead), or none if nothing's coming. */
function cleanerEmails(list, today, business) {
  var tomorrow = addDays(today, 1), week = addDays(today, 7);
  var by = {};
  list.forEach(function (t) { if (t.email && t.date <= week) (by[t.email] = by[t.email] || { name: t.cleaner, items: [] }).items.push(t); });
  return Object.keys(by).sort().map(function (email) {
    var c = by[email];
    var soon = c.items.filter(function (t) { return t.date <= tomorrow; });
    var later = c.items.filter(function (t) { return t.date > tomorrow; });
    if (!soon.length && !later.length) return null;
    var line = function (t) { return '• ' + (t.date === today ? 'TODAY' : t.date === tomorrow ? 'TOMORROW' : weekday(t.date) + ' ' + t.date) + ': ' + t.property + (t.backToBack ? '. BACK-TO-BACK: ' + t.window.toLowerCase() : '. ' + t.window) + (t.notes ? '. ' + t.notes : ''); };
    var lines = ['Hi ' + (String(c.name).split(/\s+/)[0] || 'there') + ',', ''];
    lines.push(soon.length ? 'Coming up:' : 'Nothing today or tomorrow.');
    soon.forEach(function (t) { lines.push(line(t)); });
    if (later.length) { lines.push('', 'Later this week:'); later.forEach(function (t) { lines.push(line(t)); }); }
    lines.push('', 'Thank you!', business || '');
    var b2b = soon.filter(function (t) { return t.backToBack; }).length;
    return { to: email, subject: (soon.length ? soon.length + ' turnover' + (soon.length === 1 ? '' : 's') + ' today/tomorrow' : 'Turnovers this week') + (b2b ? ' (' + b2b + ' back-to-back)' : ''), body: lines.join('\n').trim() };
  }).filter(Boolean);
}

if (typeof module !== 'undefined') {
  module.exports = { PROPERTY_HEADERS: PROPERTY_HEADERS, DIRECT_HEADERS: DIRECT_HEADERS, TURN_HEADERS: TURN_HEADERS, parseIcs: parseIcs, isBlock: isBlock, collectStays: collectStays, turnovers: turnovers, turnRows: turnRows, cleanerEmails: cleanerEmails, addDays: addDays };
}
