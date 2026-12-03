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
