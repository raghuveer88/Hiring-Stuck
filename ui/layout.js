// Pieces every screen shares: the page header with its step bar, the "saved"
// line with "How saving works", and one set of words and colours for each result
// a row can have. Pure functions: data in, HTML out.
// Shared file: change it only in the main folder (see PLAN.md).
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./html.js'), require('../src/messages.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (htmlLib, messagesLib) {
  'use strict';

  var esc = htmlLib.uiHtml.esc;
  var icon = htmlLib.uiHtml.icon;
  var messages = messagesLib.messages;
  var count = messages.count;

  var STEPS = [
    { number: 1, label: 'Upload', screen: 'upload' },
    { number: 2, label: 'Check', screen: 'check' },
    { number: 3, label: 'Send', screen: 'send' }
  ];

  // The words and colour for each place a row can end up. Every screen uses these,
  // so "Duplicate" or "Needs a check" mean the same thing everywhere.
  var GROUPS = {
    stuck: { label: 'Stuck', kind: 'stuck' },
    comingUp: { label: 'Coming up', kind: 'coming' },
    needsCheck: { label: 'Needs a check', kind: 'check' },
    fine: { label: 'Fine for now', kind: 'fine' },
    closed: { label: 'Closed', kind: 'closed' },
    setAside: { label: 'Duplicate', kind: 'aside' }
  };

  // Steps before the current one are finished: a tick, and a click goes back.
  // Steps after it up to `reachable` (a file was read) can be opened again.
  function stepItem(step, current, reachable) {
    var dot, cls;
    if (step.number < current) { dot = icon('tick', 13, '#FFFFFF', 3); cls = 'is-done'; }
    else { dot = String(step.number); cls = step.number === current ? 'is-current' : 'is-next'; }
    var inner = '<span class="stepper-dot">' + dot + '</span><span class="stepper-label">' + step.label + '</span>';
    if (step.number === current) return '<li class="stepper-item ' + cls + '"><span class="stepper-step" aria-current="step">' + inner + '</span></li>';
    if (step.number < current) {
      return '<li class="stepper-item ' + cls + '"><button type="button" class="stepper-step" data-action="go" data-screen="' + step.screen + '">' + inner +
        '<span class="visually-hidden"> (done, go back)</span></button></li>';
    }
    if (step.number <= (reachable || 0)) {
      return '<li class="stepper-item ' + cls + '"><button type="button" class="stepper-step" data-action="go" data-screen="' + step.screen + '">' + inner +
        '<span class="visually-hidden"> (open again)</span></button></li>';
    }
    return '<li class="stepper-item ' + cls + '"><span class="stepper-step">' + inner + '</span></li>';
  }

  // opts: { companyName, current: 1..3, reachable: 0..3 } for the steps, or { companyName, back: 'steps' | 'settings' }.
  function header(opts) {
    var brand = '<div class="brand"><div class="brand-mark">' + icon('logo', 20, '#FFFFFF', 2) + '</div>' +
      '<div><div class="brand-name">Stuck candidates</div>' + (opts.companyName ? '<div class="brand-company">' + esc(opts.companyName) + '</div>' : '') + '</div></div>';
    var right;
    if (opts.back === 'steps') {
      right = '<button type="button" class="btn btn-quiet btn-small" data-action="leave-settings">' + icon('back', 18, '#3D4350') + 'Back to the steps</button>';
    } else if (opts.back === 'settings') {
      right = '<button type="button" class="btn btn-quiet btn-small" data-action="go" data-screen="settings">' + icon('back', 18, '#3D4350') + 'Back to Settings</button>';
    } else {
      right = '<nav aria-label="Steps" class="stepper"><ol>' + STEPS.map(function (s) { return stepItem(s, opts.current, opts.reachable); }).join('') + '</ol></nav>' +
        '<button type="button" class="btn btn-quiet btn-small" data-action="go" data-screen="settings">' + icon('gear', 18, '#3D4350') + 'Settings</button>';
    }
    return '<header class="topbar"><div class="topbar-inner">' + brand + right + '</div></header>';
  }

  // "How saving works": three sentences behind a link, the same on every screen.
  function howSaving() {
    return '<details class="how-saving"><summary>How saving works</summary><ul>' +
      messages.ui.savingExplained().map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul></details>';
  }

  // The line shown after something is saved: a tick, where it is saved, and "How saving works".
  function savedLine() {
    return '<div class="saved-line" role="status"><span class="saved-note">' + icon('tickCircle', 18, '#1E6B3A', 2) +
      esc(messages.ui.savedHere()) + '</span>' + howSaving() + '</div>';
  }

  // A coloured label: badge('stuck', 'Stuck · 20 days').
  function badge(kind, text) {
    return '<span class="badge badge-' + esc(kind) + '">' + esc(text) + '</span>';
  }

  function closedWord(record) {
    return record.stage === 'hired' ? 'hired' : 'rejected or withdrawn';
  }

  // -> { kind, label, text } for a kept record: what happened to it, in a few words.
  // dates: the engine (formatShort).
  function resultInfo(record, dates) {
    var g = GROUPS[record.group] || GROUPS.needsCheck;
    var text;
    if (record.group === 'stuck') text = 'Stuck · ' + count(record.days, 'day');
    else if (record.group === 'comingUp') text = 'Coming up · stuck from ' + dates.formatShort(record.stuckFrom);
    else if (record.group === 'needsCheck') text = 'Needs a check · ' + (record.checkReason || 'the tool couldn\'t judge it');
    else if (record.group === 'fine') text = record.stuckFrom ? 'Fine for now · stuck from ' + dates.formatShort(record.stuckFrom) : 'Fine for now';
    else text = 'Closed · ' + closedWord(record);
    return { kind: g.kind, label: g.label, text: text };
  }

  // The same for a row set aside: an exact copy, or the record not kept from two for one job.
  function setAsideInfo(item) {
    var text = 'Duplicate · ' + messages.duplicate.what(item);
    return { kind: GROUPS.setAside.kind, label: GROUPS.setAside.label, text: text };
  }

  function resultBadge(info) {
    return badge(info.kind, info.text);
  }

  return {
    uiLayout: {
      STEPS: STEPS, GROUPS: GROUPS, header: header, howSaving: howSaving, savedLine: savedLine,
      badge: badge, resultInfo: resultInfo, setAsideInfo: setAsideInfo, resultBadge: resultBadge
    }
  };
});
