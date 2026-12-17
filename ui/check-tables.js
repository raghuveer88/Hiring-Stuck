// The tables on the Check screen: the cards under "Things to know" (people who
// applied for more than one job, two records for one job, exact copies, and the
// rows behind every other note) and the Candidates table (filters, search, pages).
// Pure functions: data in, HTML out. Owned by the check-v2 worktree (see PLAN.md, section 8).
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./html.js'), require('./layout.js'), require('../src/normalize.js'), require('../src/messages.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, ns, ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (htmlLib, layoutLib, normalize, messagesLib) {
  'use strict';

  var esc = htmlLib.uiHtml.esc;
  var icon = htmlLib.uiHtml.icon;
  var dataTable = htmlLib.uiHtml.dataTable;
  var layout = layoutLib.uiLayout;
  var count = messagesLib.messages.count;

  // Rows shown at a time, in a note card and on one page of the Candidates table.
  var STEP = 50;

  function fmt(n) { return Number(n).toLocaleString('en-US'); }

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

  // A duplicate keeps only its name, job, status and date, so its email and
  // manager are read from the file's own cells.
  function cellOf(ctx, row, field) {
    var found = ctx.result.columns && ctx.result.columns.found;
    var cells = ctx.table && ctx.table[row - 1];
    if (!found || found[field] === undefined || !cells) return '';
    return normalize.cleanDisplay(cells[found[field]] || '');
  }

  // The text of a row as she sees it in the file.
  function fieldsOf(entry, ctx) {
    var r = entry.record;
    var s = entry.aside;
    if (r) return { name: r.name, email: r.email, job: r.job, manager: r.manager, status: r.status };
    if (s) return { name: s.name, email: cellOf(ctx, s.row, 'email'), job: s.job, manager: cellOf(ctx, s.row, 'manager'), status: s.status };
    return { name: '', email: '', job: '', manager: '', status: '' };
  }

  // A readable date as "Mon 30 Nov 2026"; one the tool couldn't read, as written in the file.
  function dateHtml(entry, ctx) {
    var r = entry.record;
    var iso = r ? r.statusDate : null;
    var text = r ? r.statusDateText : (entry.aside ? entry.aside.statusDateText : '');
    if (!r && text && ctx.dates.parseDate) iso = ctx.dates.parseDate(text, ctx.settings && ctx.settings.dateOrder).date || null;
    if (iso) return esc(ctx.dates.formatLong(iso));
    if (text) return esc(text) + (r ? ' <span class="as-written">as written</span>' : '');
    return entry.record || entry.aside ? '<span class="muted">None</span>' : '';
  }

  function personHtml(f) {
    if (!f.name && !f.email) return '<span class="muted">No name or email</span>';
    return '<div class="person-name">' + (f.name ? esc(f.name) : '<span class="muted">No name</span>') + '</div>' +
      (f.email ? '<div class="person-email">' + esc(f.email).replace('@', '@<wbr>') + '</div>' : '');
  }

  function orNone(text) { return text ? esc(text) : '<span class="muted">None</span>'; }

  function resultHtml(entry, ctx) {
    if (entry.record) return layout.resultBadge(layout.resultInfo(entry.record, ctx.dates));
    if (entry.aside) return layout.resultBadge(layout.setAsideInfo(entry.aside));
    return '<span class="muted">Blank line, skipped</span>';
  }

  // What happens next with this row, in a few words.
  function nextAction(entry) {
    var r = entry.record;
    if (entry.aside) return 'Nothing: row ' + entry.aside.keptRow + ' is counted instead';
    if (!r) return '';
    if (r.group === 'stuck' || r.group === 'comingUp') return r.action || '';
    if (r.group === 'needsCheck') return r.flags.indexOf('status-unknown') >= 0 ? 'Pick a stage for this status above' : 'Check this row in Discovered';
    if (r.group === 'fine') return 'Nothing yet';
    return 'Nothing to do';
  }

  // ---------- Things to know: what each note's card holds ----------

  // Shown elsewhere on the screen: missing emails under "Who gets which list",
  // and totals that don't add up and an old file at the top.
  var SHOWN_ELSEWHERE = { unknownManager: true, totalsDontAddUp: true, oldFile: true };
  var CARD_LOOK = {
    alsoApplied: ['users', 'info'], noManager: ['users', 'info'],
    conflicts: ['duplicate', 'aside'], exactCopy: ['duplicate', 'aside'], exactCopies: ['duplicate', 'aside'],
    missingDates: ['calendar', 'check'], unreadableDates: ['calendar', 'check'], dayFirstDates: ['calendar', 'check'], futureDates: ['calendar', 'check'],
    scoreButNotDone: ['flag', 'check'], unknownStatus: ['flag', 'check'], noStatus: ['flag', 'check'], noNameOrEmailRow: ['flag', 'check'],
    sameEmailDifferentNames: ['users', 'check'], oldFile: ['clock', 'plain'], veryOld: ['clock', 'plain']
  };
  var UNITS = { people: ['person', 'people'], pairs: ['candidate', 'candidates'], copies: ['set of copies', 'sets of copies'], rows: ['row', 'rows'] };

  function visibleNotes(result) {
    return result.notes.filter(function (n) { return !SHOWN_ELSEWHERE[n.kind]; });
  }

  function uniqueSorted(rows) { return Array.from(new Set(rows)).sort(function (a, b) { return a - b; }); }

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

  var KEPT_BY = { 'kept-newer-record': 'newer', 'kept-further-record': 'further', 'kept-later-row': 'row' };

  // "Row 24 was kept because its status date is newer."
  function whyKept(set) {
    var lead = 'Row ' + set.keptRow + ' was kept';
    var reasons = set.kept ? set.kept.flags.map(function (f) { return KEPT_BY[f]; }).filter(Boolean) : [];
    var many = set.others.length > 1;
    if (!reasons.length) return lead + '.';
    if (reasons.length > 1) return lead + ' because it is the newest or the furthest along of these records.';
    if (reasons[0] === 'newer') return lead + ' because its status date is ' + (many ? 'the newest.' : 'newer.');
    if (reasons[0] === 'further') return lead + ' because it is ' + (many ? 'the furthest along.' : 'further along.');
    return lead + ' because it is the ' + (many ? 'last' : 'later') + ' row: the status date and stage are the same.';
  }

  function conflictSets(ctx, rows) {
    return setsFor(ctx, rows, 'older-record').map(function (set) { set.why = whyKept(set); return set; });
  }

  function copySets(ctx, rows) {
    return setsFor(ctx, rows, 'exact-copy');
  }

  function cardBody(note, ctx) {
    var rows = note.rows || [];
    if (!rows.length) return { shape: 'none', items: [], rowCount: 0 };
    if (note.kind === 'alsoApplied') {
      var people = personGroups(ctx, rows);
      return { shape: 'people', items: people, rowCount: people.reduce(function (n, p) { return n + p.records.length; }, 0) };
    }
    if (note.kind === 'conflicts' || note.kind === 'exactCopy' || note.kind === 'exactCopies') {
      var sets = note.kind === 'conflicts' ? conflictSets(ctx, rows) : copySets(ctx, rows);
      return { shape: note.kind === 'conflicts' ? 'pairs' : 'copies', items: sets, rowCount: sets.reduce(function (n, s) { return n + 1 + s.others.length; }, 0) };
    }
    var entries = uniqueSorted(rows).map(function (row) { return entryFor(ctx.book, row); });
    return { shape: 'rows', items: entries, rowCount: entries.length, withScore: note.kind === 'scoreButNotDone' };
  }

  // -> [{ key, kind, headline, text, icon, tone, shape, items, rowCount, withScore }], in the engine's order.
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

  // ---------- Things to know: HTML ----------

  var COL = {
    row: { label: 'Row', cls: 'num' }, candidate: { label: 'Candidate' }, job: { label: 'Job' }, manager: { label: 'Hiring manager' },
    status: { label: 'Status' }, statusInFile: { label: 'Status in the file' }, date: { label: 'Status date', cls: 'nowrap' },
    score: { label: 'Score', cls: 'nowrap' }, result: { label: 'Result' }, next: { label: 'Next action' }
  };

  // One table with a heading line for each group. groups: [{ head (HTML), rows: [[cell HTML]] }]
  function groupedTable(columns, groups, caption) {
    var head = '<thead><tr>' + columns.map(function (c) {
      return '<th scope="col"' + (c.cls ? ' class="' + c.cls + '"' : '') + '>' + esc(c.label) + '</th>';
    }).join('') + '</tr></thead>';
    var bodies = groups.map(function (g) {
      return '<tbody class="t-group"><tr class="t-group-head"><th scope="colgroup" colspan="' + columns.length + '">' + g.head + '</th></tr>' +
        g.rows.map(function (cells) {
          return '<tr>' + cells.map(function (cell, j) { return '<td' + (columns[j].cls ? ' class="' + columns[j].cls + '"' : '') + '>' + cell + '</td>'; }).join('') + '</tr>';
        }).join('') + '</tbody>';
    }).join('');
    return '<div class="t-wrap"><table class="t t-grouped"><caption class="visually-hidden">' + esc(caption) + '</caption>' + head + bodies + '</table></div>';
  }

  function peopleTable(people, ctx) {
    return groupedTable([COL.row, COL.job, COL.manager, COL.status, COL.date, COL.result], people.map(function (p) {
      return {
        head: '<span class="t-group-name">' + (p.name ? esc(p.name) : 'No name') + '</span>' +
          (p.email ? '<span class="t-group-sub">' + esc(p.email) + '</span>' : '') +
          '<span class="t-group-sub">' + count(p.records.length, 'application') + '</span>',
        rows: p.records.map(function (r) {
          var e = { row: r.row, record: r, aside: null };
          return [String(r.row), orNone(r.job), orNone(r.manager), orNone(r.status), dateHtml(e, ctx), resultHtml(e, ctx)];
        })
      };
    }), 'Every application, one block per person');
  }

  function pairsTable(sets, ctx) {
    return groupedTable([COL.row, COL.status, COL.date, COL.result], sets.map(function (set) {
      var kept = { row: set.keptRow, record: set.kept, aside: null };
      var name = set.kept ? set.kept.name : set.others[0].name;
      var job = set.kept ? set.kept.job : set.others[0].job;
      return {
        head: '<span class="t-group-name">' + (name ? esc(name) : 'No name') + '</span>' + (job ? '<span class="t-group-sub">' + esc(job) + '</span>' : '') +
          '<span class="t-group-why">' + esc(set.why) + '</span>',
        rows: [[String(set.keptRow), orNone(set.kept && set.kept.status), dateHtml(kept, ctx), layout.badge('kept', 'Kept')]].concat(set.others.map(function (s) {
          var e = { row: s.row, record: null, aside: s };
          return [String(s.row), orNone(s.status), dateHtml(e, ctx), layout.badge(layout.GROUPS.setAside.kind, layout.GROUPS.setAside.label)];
        }))
      };
    }), 'Each pair of records, the kept one first');
  }

  // The kept row and its copies side by side: one column per row.
  function copyTable(set, ctx) {
    var entries = [{ row: set.keptRow, record: set.kept, aside: null }].concat(set.others.map(function (s) { return { row: s.row, record: null, aside: s }; }));
    var fields = entries.map(function (e) { return fieldsOf(e, ctx); });
    var lines = [
      ['Result', entries.map(function (e, i) { return i === 0 ? layout.badge('kept', 'Kept') : layout.resultBadge(layout.setAsideInfo(e.aside)); })],
      ['Candidate', fields.map(function (f) { return orNone(f.name); })],
      ['Email', fields.map(function (f) { return orNone(f.email); })],
      ['Job', fields.map(function (f) { return orNone(f.job); })],
      ['Hiring manager', fields.map(function (f) { return orNone(f.manager); })],
      ['Status', fields.map(function (f) { return orNone(f.status); })],
      ['Status date', entries.map(function (e) { return dateHtml(e, ctx); })]
    ];
    return '<div class="t-wrap"><table class="t t-side"><caption class="visually-hidden">Row ' + set.keptRow + ' and its copies, side by side</caption>' +
      '<thead><tr><th scope="col"><span class="visually-hidden">Column</span></th>' +
      entries.map(function (e) { return '<th scope="col">Row ' + e.row + '</th>'; }).join('') + '</tr></thead><tbody>' +
      lines.map(function (l) { return '<tr><th scope="row">' + l[0] + '</th>' + l[1].map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></div>';
  }

  function rowsTable(entries, ctx, withScore) {
    var columns = [COL.row, COL.candidate, COL.job, COL.manager, COL.statusInFile, COL.date].concat(withScore ? [COL.score] : [], [COL.result]);
    return dataTable(columns, entries.map(function (e) {
      var f = fieldsOf(e, ctx);
      var kept = e.record || e.aside;
      var cells = [String(e.row), kept ? personHtml(f) : '', esc(f.job), kept ? orNone(f.manager) : '', esc(f.status), dateHtml(e, ctx)];
      if (withScore) cells.push(e.record && e.record.score !== null && e.record.score !== undefined ? esc(e.record.score) : '');
      cells.push(resultHtml(e, ctx));
      return cells;
    }), { caption: 'The rows this note is about' });
  }

  function cardTable(card, items, ctx) {
    if (card.shape === 'people') return peopleTable(items, ctx);
    if (card.shape === 'pairs') return pairsTable(items, ctx);
    if (card.shape === 'copies') return '<div class="stack-14">' + items.map(function (s) { return copyTable(s, ctx); }).join('') + '</div>';
    return rowsTable(items, ctx, card.withScore);
  }

  // "Showing 50 of 120 rows." and a button for the next ones, so a huge note stays fast.
  function moreHtml(card, limit) {
    if (card.items.length <= limit) return '';
    var unit = UNITS[card.shape] || UNITS.rows;
    var next = Math.min(STEP, card.items.length - limit);
    return '<div class="know-more"><span>Showing ' + fmt(limit) + ' of ' + fmt(card.items.length) + ' ' + (card.items.length === 1 ? unit[0] : unit[1]) + '.</span>' +
      '<button type="button" class="btn btn-small" data-action="check-note-more" data-card="' + esc(card.key) + '">Show ' + fmt(next) + ' more</button></div>';
  }

  // view: { openCards: { key: true }, cardLimits: { key: n } }
  function cardHtml(card, ctx, view) {
    var v = view || {};
    var mark = '<span class="know-icon tone-' + card.tone + '">' + icon(card.icon, 18, 'currentColor', 2) + '</span>';
    var words = '<span class="know-words"><strong class="know-head">' + esc(card.headline) + '</strong> <span class="know-text">' + esc(card.text) + '</span></span>';
    if (!card.rowCount) return '<div class="know-card">' + mark + words + '</div>';
    var limit = (v.cardLimits && v.cardLimits[card.key]) || STEP;
    var open = v.openCards && v.openCards[card.key];
    var toggle = '<span class="know-toggle"><span class="when-closed">Show ' + count(card.rowCount, 'row') + '</span><span class="when-open">Hide rows</span>' +
      icon('chevron', 16, 'currentColor', 2) + '</span>';
    return '<details class="know-card" data-card="' + esc(card.key) + '"' + (open ? ' open' : '') + '><summary>' + mark + words + toggle + '</summary>' +
      '<div class="know-body">' + cardTable(card, card.items.slice(0, limit), ctx) + moreHtml(card, limit) + '</div></details>';
  }

  function knowHtml(ctx, view) {
    var cards = noteCards(ctx);
    var body = cards.length ? cards.map(function (c) { return cardHtml(c, ctx, view); }).join('')
      : '<div class="know-card know-none">' + icon('tickCircle', 18, 'currentColor', 2) + '<span>Nothing else to know about this file.</span></div>';
    return '<section aria-labelledby="know-title" class="stack-14"><div><h2 id="know-title">Things to know</h2>' +
      '<p class="card-sub">What the tool noticed in this file, and what it did about it. Open a card to see its rows.</p></div>' +
      '<div class="know-list">' + body + '</div></section>';
  }

  // ---------- the Candidates table ----------

  var FILTERS = ['all', 'stuck', 'comingUp', 'needsCheck', 'fine', 'closed', 'setAside'];

  function filterLabel(key) { return key === 'all' ? 'All' : layout.GROUPS[key].label; }
  function filterKind(key) { return key === 'all' ? 'all' : layout.GROUPS[key].kind; }

  // Every row of the file in row order, each with its search text worked out once,
  // so typing in the search box stays fast on a big file.
  function candidateItems(ctx) {
    var items = [];
    for (var row = 2; row <= ctx.result.rowsRead + 1; row++) {
      var e = entryFor(ctx.book, row);
      e.fields = fieldsOf(e, ctx);
      e.filter = e.record ? e.record.group : (e.aside ? 'setAside' : 'blank');
      e.search = e.filter === 'blank' ? '' : normalize.normalizeKey([e.fields.name, e.fields.email, e.fields.job, e.fields.manager].join(' | '));
      items.push(e);
    }
    return items;
  }

  // What the screen builds once per result: the rows by number, and every row for the table.
  function prepare(result, table) {
    var ctx = { result: result, table: table || null, book: rowBook(result) };
    return { book: ctx.book, items: candidateItems(ctx) };
  }

  function candidateCounts(items) {
    var counts = { all: 0, stuck: 0, comingUp: 0, needsCheck: 0, fine: 0, closed: 0, setAside: 0 };
    items.forEach(function (e) {
      counts.all++;
      if (e.filter !== 'blank') counts[e.filter]++;
    });
    return counts;
  }

  // The rows under one filter whose name, email, job or manager contains the search.
  function filterCandidates(items, filter, search) {
    var query = normalize.normalizeKey(search || '');
    var all = !filter || filter === 'all';
    return items.filter(function (e) {
      if (!all && e.filter !== filter) return false;
      return !query || e.search.indexOf(query) >= 0;
    });
  }

  function pageOf(list, page) {
    var pages = Math.max(1, Math.ceil(list.length / STEP));
    var p = Math.min(Math.max(0, page || 0), pages - 1);
    var start = p * STEP;
    var end = Math.min(list.length, start + STEP);
    return { page: p, pages: pages, start: start, end: end, total: list.length, rows: list.slice(start, end) };
  }

  // "Showing 1–22 of 22 rows under Stuck matching "lee""
  function showingText(page, filter, search) {
    var where = (filter === 'all' ? '' : ' under ' + filterLabel(filter)) + (search ? ' matching "' + search + '"' : '');
    if (!page.total) return 'No rows' + where + '.';
    return 'Showing ' + fmt(page.start + 1) + '–' + fmt(page.end) + ' of ' + fmt(page.total) + ' ' + (page.total === 1 ? 'row' : 'rows') + where + '.';
  }

  // The cells every table on the screen shares, for the Candidates table in ui/check.js.
  var cells = { person: personHtml, orNone: orNone, date: dateHtml, result: resultHtml, nextAction: nextAction };

  return {
    uiCheckTables: {
      STEP: STEP, FILTERS: FILTERS, COL: COL, cells: cells, rowBook: rowBook, fieldsOf: fieldsOf, nextAction: nextAction,
      filterLabel: filterLabel, filterKind: filterKind,
      visibleNotes: visibleNotes, noteCards: noteCards, personGroups: personGroups, conflictSets: conflictSets, copySets: copySets,
      whyKept: whyKept, cardHtml: cardHtml, knowHtml: knowHtml,
      prepare: prepare, candidateItems: candidateItems, candidateCounts: candidateCounts, filterCandidates: filterCandidates, pageOf: pageOf,
      showingText: showingText
    }
  };
});
