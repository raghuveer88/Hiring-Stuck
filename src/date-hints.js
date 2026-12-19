// What the dates in a file say about how they are written (DEFINITION decision 12).
// These only warn: the dates are always read the way she chose, and nothing
// switches until she presses a button. Each takes the entries from records.readRows.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./dates.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (dates) {
  'use strict';

  function ordersOf(settings) {
    var chosen = settings.dateOrder === 'dayFirst' ? 'dayFirst' : 'monthFirst';
    return { chosen: chosen, other: chosen === 'dayFirst' ? 'monthFirst' : 'dayFirst' };
  }

  function onlyThe(entries, order) {
    return entries.filter(function (e) { return e.onlyOrder === order; });
  }

  function inNeedsCheck(entries) {
    return entries.filter(function (e) { return e.record.group === 'needsCheck'; }).length;
  }

  // The file plainly uses the other order: some dates can only be read that way,
  // and none only the chosen way. -> { order, example, count: how many of them
  // are under Needs a check } or null.
  function findDateOrderHint(entries, settings) {
    var o = ordersOf(settings);
    var theirs = onlyThe(entries, o.other);
    if (onlyThe(entries, o.chosen).length || !theirs.length) return null;
    return { order: o.other, example: theirs[0].record.statusDateText, count: inNeedsCheck(theirs) };
  }

  // Some dates can only be read day first and others only month first, as when
  // Excel saves a file again and rewrites only the dates it understood. Neither
  // order is right, so there is no switch: she is asked to export it again.
  // -> { order: the chosen one, dayFirst, monthFirst: an example of each, count } or null.
  function findMixedDates(entries, settings) {
    var o = ordersOf(settings);
    var dayFirst = onlyThe(entries, 'dayFirst');
    var monthFirst = onlyThe(entries, 'monthFirst');
    if (!dayFirst.length || !monthFirst.length) return null;
    return {
      order: o.chosen, dayFirst: dayFirst[0].record.statusDateText, monthFirst: monthFirst[0].record.statusDateText,
      count: inNeedsCheck(o.other === 'dayFirst' ? dayFirst : monthFirst)
    };
  }

  // The latest status change on or before the "as of" date, as read.
  function findNewestDate(entries, asOf) {
    var newest = null;
    entries.forEach(function (entry) {
      var date = entry.record.statusDate;
      if (date && date <= asOf && (!newest || date > newest)) newest = date;
    });
    return newest;
  }

  // Every date in the file reads both ways (such as 01-11-2026), so the order
  // can't be told from them. When the file looks old as read, and read the other
  // way it would be newer with no date after the "as of" date, the old-file
  // warning says so. -> { order, newest, days } or null.
  function findOtherOrderNewest(entries, settings, asOf) {
    var newest = findNewestDate(entries, asOf);
    if (!newest || dates.daysBetween(newest, asOf) <= settings.rules.oldFileNoteDays) return null;
    if (entries.some(function (e) { return e.onlyOrder; })) return null;
    var o = ordersOf(settings);
    var best = null;
    var differs = false;
    var future = false;
    entries.forEach(function (entry) {
      var theirs = dates.parseDate(entry.record.statusDateText, o.other).date;
      if (!theirs) return;
      if (theirs !== entry.record.statusDate) differs = true;
      if (theirs > asOf) future = true;
      else if (!best || theirs > best) best = theirs;
    });
    if (!differs || future || !best || best <= newest) return null;
    return { order: o.other, newest: best, days: dates.daysBetween(best, asOf) };
  }

  return {
    findDateOrderHint: findDateOrderHint, findMixedDates: findMixedDates,
    findNewestDate: findNewestDate, findOtherOrderNewest: findOtherOrderNewest
  };
});
