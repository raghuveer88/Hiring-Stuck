// The tables on the Check screen: the cards under "Things to know" (people who
// applied for more than one job, two records for one job, exact copies, and the
// rows behind every other note) and the Candidates table (filters, search, pages).
// What each card holds is worked out in ui/check-notes.js.
// Pure functions: data in, HTML out.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./html.js'), require('./layout.js'), require('../src/normalize.js'), require('../src/messages.js'), require('./check-notes.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, ns, ns, ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (htmlLib, layoutLib, normalize, messagesLib, notesLib) {
  'use strict';

  var esc = htmlLib.uiHtml.esc;
  var icon = htmlLib.uiHtml.icon;
  var dataTable = htmlLib.uiHtml.dataTable;
  var layout = layoutLib.uiLayout;
  var count = messagesLib.messages.count;
  var notes = notesLib.uiCheckNotes;
  var entryFor = notes.entryFor;

  // Rows shown at a time, in a note card and on one page of the Candidates table.
  var STEP = 50;

  function fmt(n) { return Number(n).toLocaleString('en-US'); }

  // ---------- one row of the file ----------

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

  // ---------- Things to know: HTML ----------

  var UNITS = { people: ['person', 'people'], pairs: ['candidate', 'candidates'], copies: ['set of copies', 'sets of copies'], rows: ['row', 'rows'] };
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

  // unit: what each line is, 'application' or 'record'.
  function peopleTable(people, ctx, unit) {
    return groupedTable([COL.row, COL.job, COL.manager, COL.status, COL.date, COL.result], people.map(function (p) {
      return {
        head: '<span class="t-group-name">' + (p.name ? esc(p.name) : 'No name') + '</span>' +
          (p.email ? '<span class="t-group-sub">' + esc(p.email) + '</span>' : '') +
          '<span class="t-group-sub">' + count(p.records.length, unit || 'application') + '</span>',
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
    if (card.shape === 'people') return peopleTable(items, ctx, card.unit);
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
    var cards = notes.noteCards(ctx);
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
    for (var row = 1; row <= ctx.result.rowsRead + 1; row++) {
      if (row === (ctx.result.headerRow || 1)) continue;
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
    var ctx = { result: result, table: table || null, book: notes.rowBook(result) };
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
      STEP: STEP, FILTERS: FILTERS, COL: COL, cells: cells, rowBook: notes.rowBook, fieldsOf: fieldsOf, nextAction: nextAction,
      filterLabel: filterLabel, filterKind: filterKind,
      visibleNotes: notes.visibleNotes, noteCards: notes.noteCards, personGroups: notes.personGroups, conflictSets: notes.conflictSets, copySets: notes.copySets,
      whyKept: notes.whyKept, cardHtml: cardHtml, knowHtml: knowHtml,
      prepare: prepare, candidateItems: candidateItems, candidateCounts: candidateCounts, filterCandidates: filterCandidates, pageOf: pageOf,
      showingText: showingText
    }
  };
});
