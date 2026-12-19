// The words of the sending record, shared by the report and the spreadsheet: when
// each list went out, to which address, what it held, and how it has changed since;
// and, for each candidate, whether the email that went out listed them (QA round 2,
// R2-1). It reads what src/send-log.js kept when she ticked a list, never today's
// list, so a second export or a settings change can't rewrite what was sent.
// Pure functions. See PLAN.md section 11.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./dates.js'), require('./send-log.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (dates, sendLogLib) {
  'use strict';

  var sendLog = sendLogLib.sendLog;

  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  function upperFirst(text) { return text ? text.charAt(0).toUpperCase() + text.slice(1) : text; }

  // "12 stuck, 5 coming up, 2 need a check": what an email held.
  function countsText(counts) {
    var c = counts || {};
    var parts = [];
    if (c.stuck) parts.push(c.stuck + ' stuck');
    if (c.comingUp) parts.push(c.comingUp + ' coming up');
    if (c.needsCheck) parts.push(c.needsCheck + (c.needsCheck === 1 ? ' needs a check' : ' need a check'));
    return parts.length ? parts.join(', ') : 'nothing to report';
  }

  // "3 new candidates, 2 no longer on it": sendLog.listChanges in words, '' for none.
  function changesText(changes) {
    if (!changes) return '';
    var parts = [];
    if (changes.added) parts.push(plural(changes.added, 'new candidate', 'new candidates'));
    if (changes.gone) parts.push(changes.gone + ' no longer on it');
    if (changes.moved) parts.push(changes.moved + ' in another group now');
    if (changes.toChanged) parts.push('the email address changed');
    return parts.join(', ');
  }

  function sentOf(item) { return item.entry || item.earlier || null; }

  // "Sat 19 Dec 2026, 04:10 (also sent Sat 19 Dec 2026, 03:32)", with where an earlier send came from.
  function sentWhen(item) {
    var e = sentOf(item);
    var text = dates.formatStamp(e.at) + (item.entry ? '' : ', ' + sendLog.earlierWhere(item.earlier));
    var before = (e.before || []).map(function (b) { return dates.formatStamp(b.at); });
    return before.length ? text + ' (also sent ' + before.join(' and ') + ')' : text;
  }

  // The Lists sheet's Sent, Sent to, What went out and Changed since, for one listSending item.
  function listColumns(item) {
    if (!item.emailed) return ['No email this week', '', '', ''];
    var e = sentOf(item);
    if (!e) return ['Not marked as sent', '', '', ''];
    var kept = sendLog.hasSnapshot(e);
    return [sentWhen(item), e.to || 'No address: typed in the email app', e.counts ? countsText(e.counts) : '',
      kept ? upperFirst(changesText(item.changes)) || 'No change' : upperFirst(changesText(item.changes))];
  }

  // The report's Sent cell, in one sentence.
  function reportCell(item) {
    if (!item.emailed) return 'No email this week';
    var e = sentOf(item);
    if (!e) return 'Not marked as sent';
    var text = sentWhen(item) + (e.to ? ', to ' + e.to : '') + (e.counts ? ': ' + countsText(e.counts) : '') + '.';
    var changed = changesText(item.changes);
    return changed ? text + ' Changed since: ' + changed + '.' : text;
  }

  // ---------- each candidate's "List sent" ----------

  // code -> { item, entry }: which sent email listed each candidate. Sends for this file and
  // date come first, then sends from another file for this date.
  function rowLookup(items) {
    var map = {};
    function add(item, entry) {
      if (!entry || !sendLog.hasSnapshot(entry)) return;
      ['stuck', 'comingUp', 'needsCheck'].forEach(function (g) {
        entry.rows[g].forEach(function (id) { if (!map[id]) map[id] = { item: item, entry: entry }; });
      });
    }
    items.forEach(function (item) { if (item.emailed) add(item, item.entry); });
    items.forEach(function (item) { if (item.emailed) add(item, item.earlier); });
    return map;
  }

  function listedIn(entry, id) {
    return ['stuck', 'comingUp', 'needsCheck'].some(function (g) { return entry.rows[g].indexOf(id) !== -1; });
  }

  function inAnotherEmail(hit) {
    var who = hit.item.list.isNoManager ? 'In your own email (No manager)' : 'In the email to ' + hit.item.list.manager;
    return who + ' sent ' + sentWhen(hit.item);
  }

  // record: a row of the file. owner: { index, inEmail } for the list it is on now, or null.
  // items: listSending; lookup: rowLookup(items).
  function rowText(record, owner, items, lookup) {
    var id = sendLog.candidateId(record);
    var hit = lookup[id] || null;
    var item = owner ? items[owner.index] : null;
    if (owner && owner.inEmail && item && item.emailed) {
      var e = sentOf(item);
      if (!e) return hit ? inAnotherEmail(hit) : 'Not sent yet';
      if (!sendLog.hasSnapshot(e) || listedIn(e, id)) return 'Sent ' + sentWhen(item);
      return hit ? inAnotherEmail(hit) : 'Not sent: added to the list after it was sent ' + sentWhen(item);
    }
    if (hit) return inAnotherEmail(hit);
    return owner ? 'Not in the email' : '';
  }

  return {
    sendRecord: {
      countsText: countsText, changesText: changesText, sentWhen: sentWhen,
      listColumns: listColumns, reportCell: reportCell, rowLookup: rowLookup, rowText: rowText
    }
  };
});
