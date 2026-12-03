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
