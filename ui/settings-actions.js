// What the Settings and Advanced screens do: keep a draft while she types, change
// the stage tiles (add, move, drag, delete, status names, Undo), save the draft
// after checkSettings, back up, load and reset. Browser only; installed by ui/app.js.
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { var ns = root.StuckTool = root.StuckTool || {}; for (var k in api) ns[k] = api[k]; }
})(this, function () {
  'use strict';

  function copy(value) { return JSON.parse(JSON.stringify(value)); }

  // ctx: { ns, state, engine, render, goTo, app, root, applySettings, rerun, download, showUnexpected }
  function install(ctx) {
    var ns = ctx.ns;
    var state = ctx.state;
    var sv = ns.settingsView;
    var tiles = ns.uiStages;
    var messages = ns.messages;
    var dragKey = null;

    function startDraft() {
      state.draft = copy(state.settings);
      state.jobRows = jobRowsFor(state.settings);
      state.settingsView = {};
      state.stagesView = { typing: {}, add: {} };
    }

    function stagesView() { return state.stagesView || (state.stagesView = { typing: {}, add: {} }); }

    function jobRowsFor(settings) {
      return ns.advancedView.jobRowsFor(settings, state.result ? state.result.records : []);
    }

    function isDirty() {
      return JSON.stringify(state.draft) !== JSON.stringify(state.settings) ||
        JSON.stringify(state.jobRows) !== JSON.stringify(jobRowsFor(state.settings));
    }

    function inSettings(screen) { return screen === 'settings' || screen === 'advanced'; }

    function confirmLeave() {
      return !isDirty() || ctx.root.confirm('Your changes aren\'t saved yet. Leave without saving them?');
    }

    // Called by goTo: entering the settings from a step remembers where to come back to.
    function beforeGoTo(next, current) {
      if (inSettings(next) && !inSettings(current)) { state.returnTo = current; startDraft(); }
      if (inSettings(next)) state.settingsView = { active: state.settingsView && state.settingsView.active };
    }

    // A file that could not be used may work after a settings change (a new column name).
    function placeToReturnTo() {
      return state.returnTo === 'error' && state.result ? 'check' : state.returnTo || 'upload';
    }

    function viewModel() {
      var v = state.settingsView || {};
      return {
        draft: state.draft, jobRows: state.jobRows, hasOverrides: Object.keys(state.overrides).length > 0,
        storageProblem: v.storageProblem || state.storageProblem, problems: v.problems, problemIntro: v.problemIntro,
        saved: v.saved, dirty: isDirty(), backupProblem: v.backupProblem, backupDone: v.backupDone, active: v.active
      };
    }

    function drawSettings() {
      return sv.settingsScreen(Object.assign(viewModel(), { stagesHtml: tiles.stagesSection(state.draft, stagesView()) }));
    }

    // ---------- finding things on the page ----------

    // Matching attributes by value avoids building selectors from setting keys.
    function findBy(attr, value, extra) {
      var all = ctx.app.querySelectorAll('[' + attr + ']' + (extra || ''));
      for (var i = 0; i < all.length; i++) if (all[i].getAttribute(attr) === value) return all[i];
      return null;
    }

    function focus(el) { if (el && !el.disabled) { el.focus(); return true; } return false; }

    // Read out by screen readers. Set after the redraw, so the live region already exists.
    function announce(text) {
      var box = document.getElementById('stage-announce');
      if (box) ctx.root.setTimeout(function () { box.textContent = text; }, 80);
    }

    // "Changes not saved yet" appears as she types, without drawing the screen again.
    function showDirty() {
      var note = ctx.app.querySelector('[data-settings-note]');
      if (!note) return;
      var v = { dirty: isDirty() };
      if (v.dirty) state.settingsView.saved = false;
      v.saved = state.settingsView.saved;
      if (note.getAttribute('data-settings-note') === sv.noteMode(v)) return;
      note.setAttribute('data-settings-note', sv.noteMode(v));
      note.innerHTML = sv.barNote(v);
    }

    // Any other edit makes an Undo out of date, so its button goes.
    function dropUndo() {
      var view = stagesView();
      if (!view.undo) return;
      view.undo = null;
      ctx.app.querySelectorAll('[data-action="stage-undo"]').forEach(function (b) { b.remove(); });
    }

    // ---------- typing in the boxes ----------

    function onField(el, eventType) {
      if (el.hasAttribute('data-job-name')) { state.jobRows[+el.getAttribute('data-job-name')].job = el.value; return; }
      if (el.hasAttribute('data-job-send')) { state.jobRows[+el.getAttribute('data-job-send')].sendTo = el.value; return; }
      var path = el.getAttribute('data-bind');
      if (!path) return;
      var kind = el.getAttribute('data-kind');
      if (el.type === 'radio' && !el.checked) return;
      var raw = el.type === 'checkbox' ? el.checked : el.value;
      // Text keeps exactly what she typed until saving, so spaces are not lost mid-word.
      var value = kind === 'text' || kind === 'list' ? raw : sv.readValue(kind, raw, sv.getPath(state.draft, path));
      sv.setPath(state.draft, path, value);
      if (eventType === 'change' && el.hasAttribute('data-redraw')) { ctx.render(); focus(el.id ? document.getElementById(el.id) : null); }
    }

    function typeStageField(el) {
      var key = el.getAttribute('data-key');
      var field = el.getAttribute('data-stage-field');
      var stage = state.draft.stages[tiles.indexOfStage(state.draft, key)];
      var value = field === 'limitDays' ? sv.readValue('limit', el.value, stage ? stage.limitDays : null) : el.value;
      state.draft = tiles.setStageField(state.draft, key, field, value);
    }

    function onEdit(el, eventType) {
      var view = stagesView();
      if (el.hasAttribute('data-chip-add')) { view.typing[el.getAttribute('data-chip-add')] = el.value; return; }
      if (el.hasAttribute('data-new-stage')) { view.add[el.getAttribute('data-new-stage')] = el.value; return; }
      if (el.hasAttribute('data-stage-field')) typeStageField(el);
      else onField(el, eventType);
      dropUndo();
      showDirty();
    }

    // Enter in an "Add" box adds, rather than doing nothing.
    function onKeydown(event) {
      var el = event.target;
      if (event.key !== 'Enter' || !el.hasAttribute) return;
      if (el.hasAttribute('data-chip-add')) { event.preventDefault(); addChip(el.getAttribute('data-chip-add')); }
      else if (el.hasAttribute('data-new-stage')) { event.preventDefault(); addStage(); }
    }

    // ---------- the stage tiles ----------

    function chipBox(key) { return findBy('data-chip-add', key); }
    function tileButton(key, action) { return findBy('data-key', key, '[data-action="' + action + '"]'); }
    function undoButton() { return ctx.app.querySelector('[data-action="stage-undo"]'); }

    function focusHeading(heading, options) {
      if (!heading) return;
      heading.setAttribute('tabindex', '-1');
      heading.focus(options);
    }

    function placeText(draft, key) {
      return tiles.TEXT.position(tiles.stageName(draft, key), tiles.indexOfStage(draft, key) + 1, draft.stages.length);
    }

    // One tile change: the new draft, the note to show (with Undo when `undo` holds the
    // draft from before), what to read out, and where the keyboard goes next.
    function apply(change) {
      var view = stagesView();
      if (change.draft) state.draft = change.draft;
      view.undo = change.undo || null;
      view.tileNote = change.tileNote || null;
      view.sectionNote = change.sectionNote || null;
      view.deleteWhy = change.deleteWhy || null;
      ctx.render();
      if (change.focus) change.focus();
      if (change.say) announce(change.say);
    }

    // After a move the keyboard stays on the same arrow, or the other one at either end.
    function move(key, delta) {
      var draft = tiles.moveStage(state.draft, key, delta);
      var mine = delta < 0 ? 'stage-up' : 'stage-down';
      var other = delta < 0 ? 'stage-down' : 'stage-up';
      apply({ draft: draft, say: placeText(draft, key), focus: function () { if (!focus(tileButton(key, mine))) focus(tileButton(key, other)); } });
    }

    function addChip(key) {
      var box = chipBox(key);
      var out = tiles.addStatusName(state.draft, key, box ? box.value : stagesView().typing[key] || '');
      if (out.outcome === 'blank') return focus(box);
      stagesView().typing[key] = '';
      var note = null;
      if (out.outcome === 'alreadyHere') note = { key: key, text: tiles.TEXT.alreadyHere(out.name) };
      if (out.outcome === 'moved') note = { key: key, undo: true, text: tiles.TEXT.moved(out.name, tiles.stageName(state.draft, out.from)) };
      apply({ draft: out.settings, undo: note && note.undo ? state.draft : null, tileNote: note,
        say: note ? note.text : tiles.TEXT.added(out.name, tiles.stageName(state.draft, key)), focus: function () { focus(chipBox(key)); } });
    }

    // A status removed from the last tile it was on shows its note above the tiles.
    function removeChip(el) {
      var index = +el.getAttribute('data-status');
      var spelling = el.getAttribute('data-spelling');
      var key = (state.draft.statuses[index] || {}).stage;
      var draft = tiles.removeStatusName(state.draft, index, spelling).settings;
      var note = { key: key, undo: true, text: tiles.TEXT.removed(spelling) };
      var onTile = tiles.indexOfStage(draft, key) >= 0;
      apply({ draft: draft, undo: state.draft, tileNote: onTile ? note : null, sectionNote: onTile ? null : note, say: note.text,
        focus: function () { if (!focus(chipBox(key))) focus(undoButton()); } });
    }

    function deleteStage(key) {
      var check = tiles.deleteCheck(state.draft, key);
      if (!check.ok) return apply({ deleteWhy: key, say: tiles.WHY[check.why] || '', focus: function () { focus(tileButton(key, 'stage-delete')); } });
      var note = { undo: true, text: tiles.TEXT.deleted(tiles.stageName(state.draft, key)) };
      apply({ draft: tiles.deleteStage(state.draft, key).settings, undo: state.draft, sectionNote: note, say: note.text, focus: function () { focus(undoButton()); } });
    }

    function addStage() {
      var view = stagesView();
      var nameBox = document.getElementById('new-stage-name');
      var daysBox = document.getElementById('new-stage-days');
      var label = nameBox ? nameBox.value : view.add.label || '';
      var daysText = String(daysBox ? daysBox.value : '7').trim();
      var afterBox = document.getElementById('new-stage-after');
      var after = afterBox ? afterBox.value : '';
      var out = tiles.addStage(state.draft, { label: label, limitDays: /^\d+$/.test(daysText) ? Number(daysText) : null, after: after });
      view.add = out.refused ? { label: label, limitDays: daysText, after: after, problem: out.refused } : {};
      if (out.refused) return apply({ focus: function () { focus(document.getElementById(out.refused === 'noName' ? 'new-stage-name' : 'new-stage-days')); } });
      var d = out.settings;
      apply({ draft: d, say: tiles.TEXT.stageAdded(tiles.stageName(d, out.key), tiles.indexOfStage(d, out.key) + 1, d.stages.length), focus: function () {
        var tile = findBy('data-stage', out.key, '.stage-tile');
        if (tile) tile.scrollIntoView({ block: 'center' });
        focus(chipBox(out.key));
      } });
    }

    function undo() {
      var view = stagesView();
      if (!view.undo) return;
      var key = view.tileNote && view.tileNote.key;
      apply({ draft: view.undo, focus: function () { if (!key || !focus(chipBox(key))) focusHeading(document.getElementById('st-title')); } });
    }

    function clearWording(el) {
      var index = +el.getAttribute('data-status');
      var key = (state.draft.statuses[index] || {}).stage;
      apply({ draft: tiles.clearStatusWording(state.draft, index), focus: function () { focus(chipBox(key)); } });
    }

    // ---------- dragging a tile ----------

    // The tile a drop lands on, and whether it goes below it (after), or null.
    function dropSpot(target, event) {
      var flow = target && target.closest ? target.closest('.stage-flow') : null;
      if (!flow) return null;
      var over = target.closest('.stage-tile');
      var boxes = Array.prototype.map.call(flow.querySelectorAll('.stage-tile'), function (tile) {
        var r = tile.getBoundingClientRect();
        return { key: tile.getAttribute('data-stage'), top: r.top, height: r.height };
      });
      var at = tiles.dropAt(boxes, event.clientY, over ? over.getAttribute('data-stage') : null);
      return at && { tile: findBy('data-stage', at.key, '.stage-tile'), key: at.key, after: at.after };
    }

    function clearDropMarks(alsoDragging) {
      ctx.app.querySelectorAll('.drop-before, .drop-after' + (alsoDragging ? ', .is-dragging' : '')).forEach(function (el) {
        el.classList.remove('drop-before', 'drop-after', 'is-dragging');
      });
    }

    function onDragStart(target, event) {
      var tile = target && target.closest ? target.closest('.stage-tile') : null;
      if (!tile || target.closest('input, select, textarea, button')) return;
      dragKey = tile.getAttribute('data-stage');
      tile.classList.add('is-dragging');
      var data = event && event.dataTransfer;
      if (!data) return;
      data.effectAllowed = 'move';
      data.setData('text/plain', tiles.stageName(state.draft, dragKey)); // Firefox starts a drag only with data set
      if (data.setDragImage) data.setDragImage(tile, 24, 24);
    }

    function onDragOver(target, event) {
      if (!dragKey) return;
      clearDropMarks(false);
      var spot = dropSpot(target, event);
      if (!spot || spot.key === dragKey) return;
      spot.tile.classList.add(spot.after ? 'drop-after' : 'drop-before');
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
    }

    function onDrop(target, event) {
      if (!dragKey) return;
      var key = dragKey;
      var spot = dropSpot(target, event);
      dragKey = null;
      clearDropMarks(true);
      if (!spot || spot.key === key) return;
      var draft = tiles.moveStageTo(state.draft, key, tiles.dropPosition(state.draft, key, spot.key, spot.after));
      apply({ draft: draft, say: placeText(draft, key) });
    }

    function onDragEnd() { dragKey = null; clearDropMarks(true); }

    // ---------- saving ----------

    function useSettings(next, view) {
      var problems = sv.emailProblems(next);
      var outcome = problems.length ? { ok: false, problems: [] } : ctx.applySettings(next);
      problems = problems.concat(outcome.problems || []);
      if (problems.length) {
        state.settingsView = Object.assign({}, view, { problems: problems, problemIntro: messages.ui.settingsProblems() });
        ctx.render();
        var box = ctx.app.querySelector('.save-problems');
        if (box) box.scrollIntoView({ block: 'center' });
        return;
      }
      startDraft();
      state.settingsView = Object.assign({}, view, { saved: outcome.ok, storageProblem: outcome.problem });
      if (state.table) ctx.rerun(); else ctx.render();
    }

    function save() {
      useSettings(sv.finishDraft(state.draft, state.jobRows), { active: state.settingsView.active });
    }

    function loadBackup(file) {
      file.text().then(function (text) {
        var read = ns.uiStore.readBackup(text, file.name, ns.defaultSettings);
        if (read.problem) {
          state.settingsView = { backupProblem: read.problem };
          return ctx.render();
        }
        useSettings(read.settings, {});
      }).catch(ctx.showUnexpected);
    }

    // The download is silent in some browsers, so the page says it happened.
    function downloadBackup() {
      ctx.download(ns.uiStore.backupText(state.settings), 'stuck-candidates-settings-' + ctx.engine.todayIso() + '.json', 'application/json');
      state.settingsView = Object.assign({}, state.settingsView, { backupDone: true, backupProblem: null });
      ctx.render();
    }

    function reset() {
      var sure = ctx.root.confirm('Go back to the standard settings? The changes saved in this browser will be removed. ' +
        'Download a backup first if you might want them again.');
      if (sure) useSettings(copy(ns.defaultSettings), {});
    }

    function addRow(list, row, focusSelector) {
      list.push(row);
      ctx.render();
      var boxes = ctx.app.querySelectorAll(focusSelector);
      if (boxes.length) boxes[boxes.length - 1].focus();
    }

    // Jump to a section from the side menu, and move the keyboard there too.
    function jump(el) {
      var target = el.getAttribute('data-target');
      state.settingsView.active = target;
      ctx.app.querySelectorAll('.side-link').forEach(function (link) {
        var on = link === el;
        link.classList.toggle('is-active', on);
        if (on) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
      });
      var section = document.getElementById(target);
      if (!section) return;
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      focusHeading(section.querySelector('h2'), { preventScroll: true });
    }

    // Closing the tab with unsaved changes asks first, as leaving the screen does.
    ctx.root.addEventListener('beforeunload', function (event) {
      if (!inSettings(state.screen) || !state.draft || !isDirty()) return;
      event.preventDefault();
      event.returnValue = '';
    });

    function keyOf(el) { return el.getAttribute('data-key'); }

    return {
      draws: {
        settings: drawSettings,
        advanced: function () { return ns.advancedView.advancedScreen(viewModel()); }
      },
      beforeGoTo: beforeGoTo, onBackupFile: loadBackup, onKeydown: onKeydown,
      onInput: function (el) { onEdit(el, 'input'); },
      onChange: function (el) { onEdit(el, 'change'); },
      onDragStart: onDragStart, onDragOver: onDragOver, onDrop: onDrop, onDragEnd: onDragEnd,
      actions: {
        'leave-settings': function () { if (confirmLeave()) ctx.goTo(placeToReturnTo()); },
        'advanced-cancel': function () { if (confirmLeave()) { startDraft(); ctx.goTo('settings'); } },
        'settings-save': save,
        'settings-reset': reset,
        'settings-jump': jump,
        'backup-download': downloadBackup,
        'backup-load': function () { var input = document.getElementById('backup-input'); if (input) input.click(); },
        'add-manager': function () { addRow(state.draft.managers, { name: '', aliases: [], email: '', isNew: true }, '[data-bind^="managers."][data-bind$=".name"]'); },
        'add-job': function () { addRow(state.jobRows, { job: '', sendTo: '', isNew: true }, '[data-job-name]'); },
        'stage-up': function (el) { move(keyOf(el), -1); },
        'stage-down': function (el) { move(keyOf(el), 1); },
        'stage-delete': function (el) { deleteStage(keyOf(el)); },
        'stage-add': addStage,
        'stage-undo': undo,
        'chip-add': function (el) { addChip(keyOf(el)); },
        'chip-remove': removeChip,
        'status-wording-clear': clearWording
      }
    };
  }

  return { uiSettingsActions: { install: install } };
});
