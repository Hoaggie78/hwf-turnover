/**
 * @OnlyCurrentDoc
 * Turnover Calendar 0.1.0: a free Hoagie Work Force tool. https://github.com/Hoaggie78/hwf-turnover
 * Paste this whole file into Extensions > Apps Script (replacing what is there), save, then reload the sheet.
 * Generated from src/ by tools/bundle.js. Edit src/, not this file.
 */
// ===== Core.js =====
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

// ===== Sample.js =====
/**
 * Turnover Calendar: two made-up properties and their calendars, written as the iCal text Airbnb and VRBO
 * export. Not real listings, guests or links.
 */

var SAMPLE_AIRBNB_URL = 'https://www.airbnb.com/calendar/ical/000000.ics?s=sample';
var SAMPLE_VRBO_URL = 'https://www.vrbo.com/icalendar/sample.ics';

var SAMPLE_PROPERTIES = [
  ['Redwood Hollow Cottage', SAMPLE_AIRBNB_URL, SAMPLE_VRBO_URL, '', 'Rosa (sample)', 'rosa@example.com', '11 am', '3 pm', 'Extra towels in the hall closet. Check the hot tub cover.'],
  ['Bay View Studio', '', '', '', 'Rosa (sample)', 'rosa@example.com', '10 am', '4 pm', 'Studio key in the lockbox (code in the cleaner group text).'],
];

// Built relative to "today" so the demo always shows upcoming turnovers.
function sampleFeeds(today) {
  var d = function (n) { return addDays(today, n).replace(/-/g, ''); };
  var ev = function (s, e, sum, uid) { return ['BEGIN:VEVENT', 'DTSTART;VALUE=DATE:' + d(s), 'DTEND;VALUE=DATE:' + d(e), 'SUMMARY:' + sum, 'UID:' + uid, 'END:VEVENT'].join('\r\n'); };
  var cal = function (events) { return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sample//EN'].concat(events).concat(['END:VCALENDAR']).join('\r\n'); };
  var feeds = {};
  feeds[SAMPLE_AIRBNB_URL] = cal([ev(-2, 0, 'Reserved', 'a1'), ev(0, 3, 'Reserved', 'a2'), ev(5, 8, 'Airbnb (Not available)', 'a3'), ev(9, 12, 'Reserved', 'a4')]);
  feeds[SAMPLE_VRBO_URL] = cal([ev(3, 5, 'Reserved - Jordan', 'v1')]);
  return feeds;
}

function sampleDirect(today) {
  return [['Bay View Studio', 'Pat (returning guest)', addDays(today, -1), addDays(today, 1)], ['Bay View Studio', 'Lee', addDays(today, 4), addDays(today, 6)]];
}

if (typeof module !== 'undefined') {
  var core = require('./Core.js');
  addDays = core.addDays; // eslint-disable-line no-global-assign
  module.exports = { SAMPLE_PROPERTIES: SAMPLE_PROPERTIES, sampleFeeds: sampleFeeds, sampleDirect: sampleDirect, SAMPLE_AIRBNB_URL: SAMPLE_AIRBNB_URL };
}

// ===== Sheet.js =====
/**
 * Turnover Calendar: the spreadsheet (Apps Script only).
 * Tabs: Settings, Properties (calendar links, cleaner), Direct bookings, Turnovers (next 30 days).
 * Every morning at 6 it re-reads the calendars and emails each cleaner (as Gmail drafts by default).
 */

var SETTINGS_ROWS = [
  ['Your name or business', 'Sample Rentals', 'Signs the cleaner emails.'],
  ['Days to show', 30, 'How far ahead the Turnovers tab looks.'],
  ['Cleaner emails', 'Draft', 'Draft = saved in your Gmail Drafts each morning for you to send. Send = sent at 6 a.m. automatically. Off = none.'],
];

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Turnovers')
    .addItem('Set up (first time)', 'setUp')
    .addItem('Refresh calendars now', 'refresh')
    .addItem('Make cleaner emails now', 'emailCleanersNow')
    .addSeparator()
    .addItem('Load sample properties (demo)', 'loadSampleData')
    .addItem('Turn off the morning run', 'turnOff')
    .addToUi();
}

function setUp() {
  var s = header_('Settings', ['Setting', 'Value', 'What it means'], [220, 160, 640]);
  if (s.getLastRow() < 2) {
    s.getRange(2, 1, SETTINGS_ROWS.length, 3).setValues(SETTINGS_ROWS);
    s.getRange('B4').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Draft', 'Send', 'Off']).build());
  }
  header_('Properties', PROPERTY_HEADERS, [200, 260, 260, 200, 130, 190, 110, 110, 320]);
  header_('Direct bookings', DIRECT_HEADERS, [200, 220, 110, 110]);
  header_('Turnovers', TURN_HEADERS, [100, 100, 200, 220, 260, 110, 130, 260]);
  var first = SpreadsheetApp.getActive().getSheetByName('Sheet1');
  if (first && first.getLastRow() < 1) SpreadsheetApp.getActive().deleteSheet(first);
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'morningRun') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('morningRun').timeBased().everyDays(1).atHour(6).create();
  SpreadsheetApp.getActive().setActiveSheet(sheet_('Properties'));
  SpreadsheetApp.getUi().alert('Set up. On Properties, paste each listing\'s calendar link (Airbnb: Calendar > Availability > Connect calendars > Export calendar; VRBO: Calendar > Import/Export > Export). Add your cleaner\'s email. Then Turnovers > Refresh calendars now.');
}

function header_(name, headers, widths) {
  var s = sheet_(name);
  if (s.getLastRow() >= 1) return s;
  s.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  s.setFrozenRows(1);
  widths.forEach(function (w, i) { s.setColumnWidth(i + 1, w); });
  return s;
}

function rows_(name, width) {
  var s = sheet_(name);
  return s.getLastRow() < 2 ? [] : s.getRange(2, 1, s.getLastRow() - 1, width).getValues();
}

function setting_(name) {
  var r = rows_('Settings', 2).filter(function (x) { return x[0] === name; })[0];
  return r ? r[1] : '';
}

function today_() { return Utilities.formatDate(new Date(), SpreadsheetApp.getActive().getSpreadsheetTimeZone(), 'yyyy-MM-dd'); }

/** Downloads every calendar link once. Sample links are answered with the built-in sample calendars. */
function fetchFeeds_(propertyRows) {
  var feeds = {};
  var sample = sampleFeeds(today_());
  propertyRows.forEach(function (r) {
    [r[1], r[2], r[3]].forEach(function (url) {
      url = String(url || '').trim();
      if (!url || feeds[url] !== undefined || !/^https:\/\//i.test(url)) return;
      if (sample[url]) { feeds[url] = sample[url]; return; }
      try {
        var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
        if (res.getResponseCode() === 200 && /BEGIN:VCALENDAR/.test(res.getContentText())) feeds[url] = res.getContentText();
      } catch (e) { /* reported as "couldn't read" */ }
    });
  });
  return feeds;
}

function build_() {
  var props = rows_('Properties', PROPERTY_HEADERS.length);
  var res = collectStays(props, fetchFeeds_(props), rows_('Direct bookings', DIRECT_HEADERS.length));
  var list = turnovers(res.stays, props, today_(), Number(setting_('Days to show')) || 30);
  var t = sheet_('Turnovers');
  t.clear();
  t.getRange(1, 1, 1, TURN_HEADERS.length).setValues([TURN_HEADERS]).setFontWeight('bold');
  t.setFrozenRows(1);
  var rows = turnRows(list);
  if (rows.length) {
    t.getRange(2, 1, rows.length, TURN_HEADERS.length).setValues(rows);
    list.forEach(function (x, i) { if (x.backToBack) t.getRange(i + 2, 1, 1, TURN_HEADERS.length).setBackground('#fff2cc'); });
  } else t.getRange(2, 1).setValue('No turnovers in the next ' + (Number(setting_('Days to show')) || 30) + ' days.');
  if (res.problems.length) t.getRange(rows.length + 3, 1).setValue('Check: ' + res.problems.join(' | ')).setFontColor('#a33');
  t.getRange(rows.length + 4, 1).setValue('Updated ' + new Date().toLocaleString() + '. Back-to-back days (a guest arrives the same day) are highlighted.').setFontColor('#666');
  return { list: list, problems: res.problems };
}

function refresh() {
  var res = build_();
  SpreadsheetApp.getActive().setActiveSheet(sheet_('Turnovers'));
  var b2b = res.list.filter(function (x) { return x.backToBack; }).length;
  SpreadsheetApp.getUi().alert(res.list.length + ' turnovers coming up' + (b2b ? ', ' + b2b + ' back-to-back' : '') + '.' + (res.problems.length ? '\n\nCheck:\n' + res.problems.join('\n') : ''));
}

function emails_() {
  var mode = String(setting_('Cleaner emails') || 'Draft');
  if (mode === 'Off') return [];
  var res = build_();
  return cleanerEmails(res.list, today_(), String(setting_('Your name or business') || '')).map(function (m) {
    if (mode === 'Send') GmailApp.sendEmail(m.to, m.subject, m.body); else GmailApp.createDraft(m.to, m.subject, m.body);
    return (mode === 'Send' ? 'Sent to ' : 'Draft for ') + m.to + ': ' + m.subject;
  });
}

function emailCleanersNow() {
  var made = emails_();
  SpreadsheetApp.getUi().alert(made.length ? made.join('\n') + (String(setting_('Cleaner emails')) === 'Draft' ? '\n\nThey\'re in your Gmail Drafts.' : '') : 'No emails: no cleaner email addresses, no turnovers this week, or Cleaner emails is Off.');
}

function morningRun() {
  try { emails_(); } catch (e) { console.warn(e.message); build_(); }
}

function loadSampleData() {
  var ui = SpreadsheetApp.getUi();
  if (rows_('Properties', 1).length && ui.alert('Replace Properties and Direct bookings with made-up sample properties?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  if (sheet_('Settings').getLastRow() < 2) setUp();
  [['Properties', SAMPLE_PROPERTIES], ['Direct bookings', sampleDirect(today_())]].forEach(function (x) {
    var s = sheet_(x[0]);
    if (s.getLastRow() > 1) s.getRange(2, 1, s.getLastRow() - 1, s.getLastColumn()).clearContent();
    s.getRange(2, 1, x[1].length, x[1][0].length).setValues(x[1]);
  });
  refresh();
}

function turnOff() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'morningRun') ScriptApp.deleteTrigger(t); });
  SpreadsheetApp.getUi().alert('The morning run is off. Use Set up to turn it back on.');
}

function sheet_(name) {
  var ss = SpreadsheetApp.getActive();
  return ss.getSheetByName(name) || ss.insertSheet(name);
}
