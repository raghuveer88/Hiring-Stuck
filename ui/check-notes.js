// What each card under "Things to know" on the Check screen holds: which notes
// get a card, its icon and tone, and the rows behind it, grouped by person or by
// kept record. Pure functions: data in, data out. The HTML is in ui/check-tables.js.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('../src/normalize.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (normalize) {
  'use strict';

  // ---------- one row of the file ----------

  // Every kept record and every duplicate, by row number. Built once per result.
  function rowBook(result) {
    var records = new Map();
    var aside = new Map();
    result.records.forEach(function (r) { records.set(r.row, r); });
    result.setAside.forEach(function (s) { aside.set(s.row, s); });
    return { records: records, aside: aside };
  }

  // { row, record, aside }: a kept record, a duplicate, or (neither) a blank line.
  function entryFor(book, row) {
    return { row: row, record: book.records.get(row) || null, aside: book.aside.get(row) || null };
  }

  function uniqueSorted(rows) { return Array.from(new Set(rows)).sort(function (a, b) { return a - b; }); }

  // ---------- which notes get a card, and how it looks ----------

  // Shown elsewhere on the screen: missing emails under "Who gets which list",
  // and totals that don't add up, an old file and the date order at the top.
  var SHOWN_ELSEWHERE = { unknownManager: true, totalsDontAddUp: true, oldFile: true, dateOrder: true };
  var CARD_LOOK = {
    alsoApplied: ['users', 'info'], noManager: ['users', 'info'], managerMeansNobody: ['users', 'info'],
    conflicts: ['duplicate', 'aside'], exactCopy: ['duplicate', 'aside'], exactCopies: ['duplicate', 'aside'], bothKept: ['duplicate', 'check'],
    missingDates: ['calendar', 'check'], unreadableDates: ['calendar', 'check'], dayFirstDates: ['calendar', 'check'],
    monthFirstDates: ['calendar', 'check'], futureDates: ['calendar', 'check'],
    scoreButNotDone: ['flag', 'check'], unknownStatus: ['flag', 'check'], noStatus: ['flag', 'check'], noNameOrEmailRow: ['flag', 'check'],
    sameEmailDifferentNames: ['users', 'check'], oldFile: ['clock', 'plain'], veryOld: ['clock', 'plain']
  };

  function visibleNotes(result) {
    return result.notes.filter(function (n) { return !SHOWN_ELSEWHERE[n.kind]; });
  }

  // ---------- grouping the rows behind a card ----------

  // The same person, as the engine matches them: by email (plus the name when one
  // email has different names: they are different people), or with no email by name.
  function personKey(record) {
    var email = normalize.normalizeEmail(record.email);
    var name = normalize.normalizeKey(record.name);
    if (!email) return 'name:' + name;
    return 'email:' + email + (record.flags.indexOf('same-email-different-names') >= 0 ? '\u0001' + name : '');
  }

  // One group per person, in order of their first row, each with their applications.
  function personGroups(ctx, rows) {
    var groups = new Map();
    uniqueSorted(rows).forEach(function (row) {
      var r = ctx.book.records.get(row);
      if (!r) return;
      var key = personKey(r);
      if (!groups.has(key)) groups.set(key, { name: r.name, email: r.email, records: [] });
      groups.get(key).records.push(r);
    });
    return Array.from(groups.values());
  }

  // Records kept side by side because the tool couldn't choose: one group per
  // candidate and job, so two people with the same name stay apart only by job.
  function bothKeptGroups(ctx) {
    return (ctx.result.bothKept || []).map(function (p) {
      var records = uniqueSorted(p.rows).map(function (row) { return ctx.book.records.get(row); }).filter(Boolean);
      return { name: p.name, email: records.length ? records[0].email : '', records: records };
    }).filter(function (g) { return g.records.length; });
  }

  // The kept record and the rows set aside for it, one set per kept row.
  function setsFor(ctx, rows, reason) {
    var inNote = new Set(rows);
    var sets = new Map();
    ctx.result.setAside.forEach(function (s) {
      if (s.reason !== reason || !inNote.has(s.row)) return;
      if (!sets.has(s.keptRow)) sets.set(s.keptRow, { keptRow: s.keptRow, kept: ctx.book.records.get(s.keptRow) || null, others: [] });
      sets.get(s.keptRow).others.push(s);
    });
    return Array.from(sets.values()).sort(function (a, b) { return a.keptRow - b.keptRow; });
  }

  var KEPT_BY = { 'kept-newer-record': 'newer', 'kept-further-record': 'further', 'kept-later-row': 'row', 'kept-reapplied': 'reapplied' };

  // "Row 24 was kept because its status date is newer."
  function whyKept(set) {
    var lead = 'Row ' + set.keptRow + ' was kept';
    var reasons = set.kept ? set.kept.flags.map(function (f) { return KEPT_BY[f]; }).filter(Boolean) : [];
    var many = set.others.length > 1;
    if (!reasons.length) return lead + '.';
    if (reasons.length > 1) return lead + ' because it is the newest or the furthest along of these records.';
    if (reasons[0] === 'newer') return lead + ' because its status date is ' + (many ? 'the newest.' : 'newer.');
    if (reasons[0] === 'further') return lead + ' because it is ' + (many ? 'the furthest along.' : 'further along.');
    if (reasons[0] === 'reapplied') return lead + ' because it is newer and still open: ' + (many ? 'the others' : 'the other one') + ' had already closed.';
    return lead + ' because it is the ' + (many ? 'last' : 'later') + ' row: the status date and stage are the same.';
  }

  function conflictSets(ctx, rows) {
    return setsFor(ctx, rows, 'older-record').map(function (set) { set.why = whyKept(set); return set; });
  }

  function copySets(ctx, rows) {
    return setsFor(ctx, rows, 'exact-copy');
  }

  function peopleBody(people, unit) {
    return { shape: 'people', items: people, unit: unit, rowCount: people.reduce(function (n, p) { return n + p.records.length; }, 0) };
  }

  function cardBody(note, ctx) {
    var rows = note.rows || [];
    if (!rows.length) return { shape: 'none', items: [], rowCount: 0 };
    if (note.kind === 'alsoApplied') return peopleBody(personGroups(ctx, rows), 'application');
    if (note.kind === 'bothKept') return peopleBody(bothKeptGroups(ctx), 'record');
    if (note.kind === 'conflicts' || note.kind === 'exactCopy' || note.kind === 'exactCopies') {
      var sets = note.kind === 'conflicts' ? conflictSets(ctx, rows) : copySets(ctx, rows);
      return { shape: note.kind === 'conflicts' ? 'pairs' : 'copies', items: sets, rowCount: sets.reduce(function (n, s) { return n + 1 + s.others.length; }, 0) };
    }
    var entries = uniqueSorted(rows).map(function (row) { return entryFor(ctx.book, row); });
    return { shape: 'rows', items: entries, rowCount: entries.length, withScore: note.kind === 'scoreButNotDone' };
  }

  // -> [{ key, kind, headline, text, icon, tone, shape, items, rowCount, unit, withScore }], in the engine's order.
  function noteCards(ctx) {
    var seen = {};
    return visibleNotes(ctx.result).map(function (note) {
      seen[note.kind] = (seen[note.kind] || 0) + 1;
      var look = CARD_LOOK[note.kind] || ['info', 'plain'];
      var card = { key: note.kind + '-' + (seen[note.kind] - 1), kind: note.kind, headline: note.headline, text: note.text, icon: look[0], tone: look[1] };
      var body = cardBody(note, ctx);
      Object.keys(body).forEach(function (k) { card[k] = body[k]; });
      return card;
    });
  }

  return {
    uiCheckNotes: {
      rowBook: rowBook, entryFor: entryFor, uniqueSorted: uniqueSorted, visibleNotes: visibleNotes, noteCards: noteCards,
      personGroups: personGroups, bothKeptGroups: bothKeptGroups, conflictSets: conflictSets, copySets: copySets, whyKept: whyKept
    }
  };
});
