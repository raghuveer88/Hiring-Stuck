// Small helpers for building screen HTML as strings, so the screens can be
// tested in Node without a browser. Every value from a file goes through esc().
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { var ns = root.StuckTool = root.StuckTool || {}; for (var k in api) ns[k] = api[k]; }
})(this, function () {
  'use strict';

  var ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  function esc(value) {
    var text = value === null || value === undefined ? '' : String(value);
    return text.replace(/[&<>"']/g, function (ch) { return ESCAPES[ch]; });
  }

  // Icon paths copied from the mockups (24 x 24 view box, stroked).
  var ICON_PATHS = {
    logo: '<path d="M10 6h10M10 12h10M10 18h10"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    next: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    upload: '<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/><path d="M7 9l5-5 5 5"/><path d="M12 4v12"/>',
    download: '<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2M7 11l5 5 5-5M12 4v12"/>',
    calendar: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M16 3v4M8 3v4M4 11h16"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    warning: '<path d="M12 9v4M12 17h.01"/><path d="M10.4 3.6L2.3 17.1a1.9 1.9 0 0 0 1.6 2.9h16.2a1.9 1.9 0 0 0 1.6-2.9L13.6 3.6a1.9 1.9 0 0 0-3.2 0z"/>',
    tick: '<path d="M5 12l5 5L20 7"/>',
    tickCircle: '<circle cx="12" cy="12" r="9"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
    print: '<path d="M7 9V3h10v6M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v7H7z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
    up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 4.9.7c0 1.7-2.4 2.3-2.4 3.8M12 17h.01"/>',
    duplicate: '<rect x="8" y="8" width="12" height="12" rx="2"/><rect x="4" y="4" width="12" height="12" rx="2"/>',
    check: '<path d="M9 12l2 2 4-4"/><rect x="3" y="3" width="18" height="18" rx="4"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    chevron: '<path d="M9 6l6 6-6 6"/>'
  };

  // icon('gear', 18, '#3F4552') -> an inline SVG, hidden from screen readers.
  function icon(name, size, color, strokeWidth) {
    return '<svg aria-hidden="true" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="' +
      color + '" stroke-width="' + (strokeWidth || 1.8) + '" stroke-linecap="round" stroke-linejoin="round">' +
      ICON_PATHS[name] + '</svg>';
  }

  // A table. columns: [{ label, cls }], rows: [[cell HTML, ...]] (escape values with esc first).
  // opts: { caption (screen readers), cls, rowCls: function (index) -> class }.
  function dataTable(columns, rows, opts) {
    var o = opts || {};
    var head = '<thead><tr>' + columns.map(function (c) {
      return '<th scope="col"' + (c.cls ? ' class="' + c.cls + '"' : '') + '>' + esc(c.label) + '</th>';
    }).join('') + '</tr></thead>';
    var body = '<tbody>' + rows.map(function (cells, i) {
      var cls = o.rowCls ? o.rowCls(i) : '';
      return '<tr' + (cls ? ' class="' + cls + '"' : '') + '>' + cells.map(function (cell, j) {
        var c = columns[j] || {};
        return '<td' + (c.cls ? ' class="' + c.cls + '"' : '') + '>' + cell + '</td>';
      }).join('') + '</tr>';
    }).join('') + '</tbody>';
    var caption = o.caption ? '<caption class="visually-hidden">' + esc(o.caption) + '</caption>' : '';
    return '<div class="t-wrap"><table class="t' + (o.cls ? ' ' + o.cls : '') + '">' + caption + head + body + '</table></div>';
  }

  // A boxed message. kind: 'info' | 'warn' | 'good' | 'problem'. html is already escaped.
  function notice(kind, html, role) {
    var icons = { info: ['info', '#1F47B0'], warn: ['warning', '#7A5306'], good: ['tickCircle', '#1E6B3A'], problem: ['warning', '#9A3A0B'] };
    var pick = icons[kind] || icons.info;
    return '<div class="notice notice-' + kind + '"' + (role ? ' role="' + role + '"' : '') + '>' +
      '<span class="notice-icon">' + icon(pick[0], 20, pick[1], 2) + '</span><div class="notice-body">' + html + '</div></div>';
  }

  // Shown where a list or table has nothing in it.
  function emptyState(title, text) {
    return '<div class="empty"><div class="empty-title">' + esc(title) + '</div>' + (text ? '<div class="empty-text">' + esc(text) + '</div>' : '') + '</div>';
  }

  return { uiHtml: { esc: esc, icon: icon, dataTable: dataTable, notice: notice, emptyState: emptyState } };
});
