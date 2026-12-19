// The Hiring stages tiles on Settings: one tile per stage, top to bottom, with its
// day limit, its status names as chips, and its reason and next action. Pure functions:
// each change takes settings and returns new settings, and the tiles are HTML strings.
// Loaded after ui/settings.js, so it may use the settings form helpers.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./html.js'), require('./settings.js'), require('../src/normalize.js'), require('../src/settings-tools.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, ns, ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (htmlLib, settingsLib, normalize, tools) {
  'use strict';

  var esc = htmlLib.uiHtml.esc;
  var icon = htmlLib.uiHtml.icon;
  var notice = htmlLib.uiHtml.notice;
  var sv = settingsLib.settingsView;

  var NEEDED = ['hired', 'rejected'];
  var FIELDS = ['label', 'limitDays', 'reason', 'action'];

  function copy(value) { return JSON.parse(JSON.stringify(value)); }

  function indexOfStage(settings, key) {
    for (var i = 0; i < settings.stages.length; i++) if (settings.stages[i].key === key) return i;
    return -1;
  }

  function stageOf(settings, key) {
    return settings.stages[indexOfStage(settings, key)] || null;
  }

  function stageName(settings, key) {
    var stage = stageOf(settings, key);
    return stage ? normalize.cleanDisplay(stage.label) || 'a stage with no name' : 'no stage';
  }

  // The stages the score rule uses, while it is on (the same list checkSettings checks).
  function scoreRuleStages(settings) {
    var rules = settings.rules || {};
    if (rules.scoreMeansDone === false) return [];
    return (rules.scoreStatuses || []).concat([tools.SCORE_TARGET]);
  }

  // ---------- changes to the stages ----------

  // A new stage goes just above the first closed one (Hired), among the open stages.
  function insertIndex(settings) {
    for (var i = 0; i < settings.stages.length; i++) if (settings.stages[i].closed) return i;
    return settings.stages.length;
  }

  // fields: { label, limitDays, after } -> { settings, key }, or { settings (unchanged), refused: 'noName' | 'noLimit' }.
  // `after` is the key of the stage it goes below; without it, it goes above the first closed stage.
  function addStage(settings, fields) {
    var label = normalize.cleanDisplay(fields.label);
    if (!label) return { settings: settings, refused: 'noName' };
    var days = fields.limitDays;
    if (!(typeof days === 'number' && Math.floor(days) === days && days >= 0 && days <= tools.MAX_DAYS)) return { settings: settings, refused: 'noLimit' };
    var next = copy(settings);
    var key = tools.newStageKey(next);
    var after = fields.after ? indexOfStage(next, fields.after) : -1;
    next.stages.splice(after >= 0 ? after + 1 : insertIndex(next), 0, { key: key, label: label, limitDays: fields.limitDays, closed: false, reason: '', action: '' });
    return { settings: next, key: key };
  }

  // Text is kept as typed (cleaned when saved), so a space typed mid-word is not lost.
  // A closed stage has no day limit and no wording: managers are never told about it.
  function setStageField(settings, key, field, value) {
    var next = copy(settings);
    var stage = stageOf(next, key);
    if (!stage || FIELDS.indexOf(field) < 0) return next;
    if (stage.closed && field !== 'label') return next;
    stage[field] = value;
    return next;
  }

  function renameStage(settings, key, label) {
    return setStageField(settings, key, 'label', label);
  }

  // delta: -1 moves the stage up one place, +1 down one place.
  function moveStage(settings, key, delta) {
    var from = indexOfStage(settings, key);
    return from < 0 ? copy(settings) : moveStageTo(settings, key, from + delta);
  }

  // Moves the stage so it ends at `position` (0 is the top).
  function moveStageTo(settings, key, position) {
    var next = copy(settings);
    var from = indexOfStage(next, key);
    if (from < 0) return next;
    var to = Math.max(0, Math.min(next.stages.length - 1, position));
    var moved = next.stages.splice(from, 1)[0];
    next.stages.splice(to, 0, moved);
    return next;
  }

  // Where a drop lands. boxes: the tiles on screen, top to bottom ([{ key, top, height }]).
  // Over a tile (overKey), its upper half drops above it; in a gap, the next tile down counts.
  // -> { key, after } or null.
  function dropAt(boxes, y, overKey) {
    var pick = boxes.filter(function (b) { return b.key === overKey; })[0] || boxes.filter(function (b) { return y < b.top + b.height; })[0];
    if (!pick) return boxes.length ? { key: boxes[boxes.length - 1].key, after: true } : null;
    return { key: pick.key, after: y > pick.top + pick.height / 2 };
  }

  // Where a dragged stage ends when dropped on the tile `targetKey`: above it, or below it (after).
  function dropPosition(settings, key, targetKey, after) {
    var from = indexOfStage(settings, key);
    var slot = indexOfStage(settings, targetKey) + (after ? 1 : 0);
    return from < slot ? slot - 1 : slot;
  }

  function statusesIn(settings, key) {
    return (settings.statuses || []).filter(function (status) { return status.stage === key; });
  }

  // -> { ok: true } or { ok: false, why: 'needed' | 'scoreRule' | 'hasStatusNames' }.
  // A stage with status names can't go, so no candidate can disappear.
  function deleteCheck(settings, key) {
    if (NEEDED.indexOf(key) >= 0) return { ok: false, why: 'needed' };
    if (scoreRuleStages(settings).indexOf(key) >= 0) return { ok: false, why: 'scoreRule' };
    if (statusesIn(settings, key).length) return { ok: false, why: 'hasStatusNames' };
    return { ok: true };
  }

  // -> { settings } or { settings (unchanged), refused: why }.
  function deleteStage(settings, key) {
    var check = deleteCheck(settings, key);
    if (!check.ok) return { settings: settings, refused: check.why };
    var next = copy(settings);
    next.stages.splice(indexOfStage(next, key), 1);
    return { settings: next };
  }

  // ---------- status names (the chips) ----------

  function spellingsOf(status) {
    return [status.name].concat(status.aliases || []);
  }

  // -> { index, spelling } of the status that already uses this name, or null.
  function findSpelling(settings, name) {
    var key = normalize.normalizeKey(name);
    var statuses = settings.statuses || [];
    for (var i = 0; i < statuses.length; i++) {
      var spellings = spellingsOf(statuses[i]);
      for (var j = 0; j < spellings.length; j++) if (normalize.normalizeKey(spellings[j]) === key) return { index: i, spelling: spellings[j] };
    }
    return null;
  }

  // Takes one spelling off a status, in place. The first other spelling becomes the
  // name; with none left the status goes. Returns true when the status went.
  function takeSpelling(next, index, spelling) {
    var status = next.statuses[index];
    var key = normalize.normalizeKey(spelling);
    if (normalize.normalizeKey(status.name) !== key) {
      status.aliases = (status.aliases || []).filter(function (a) { return normalize.normalizeKey(a) !== key; });
      return false;
    }
    if ((status.aliases || []).length) { status.name = status.aliases.shift(); return false; }
    next.statuses.splice(index, 1);
    return true;
  }

  // -> { settings, outcome: 'added' | 'moved' | 'alreadyHere' | 'blank', name, from }.
  // A name already under another stage moves here, and `from` says where it was,
  // so the same name is never in two places.
  function addStatusName(settings, stageKey, typed) {
    var name = normalize.cleanDisplay(typed);
    if (!name || !stageOf(settings, stageKey)) return { settings: settings, outcome: 'blank', name: name };
    var found = findSpelling(settings, name);
    if (found && settings.statuses[found.index].stage === stageKey) return { settings: settings, outcome: 'alreadyHere', name: found.spelling };
    var next = copy(settings);
    next.statuses = next.statuses || [];
    var from = null;
    if (found) {
      from = next.statuses[found.index].stage;
      takeSpelling(next, found.index, found.spelling);
    }
    next.statuses.push({ name: name, aliases: [], stage: stageKey });
    return { settings: next, outcome: found ? 'moved' : 'added', name: name, from: from };
  }

  // -> { settings, removedStatus }. Rows with that name then show under "Needs a check".
  function removeStatusName(settings, index, spelling) {
    var next = copy(settings);
    if (!next.statuses || !next.statuses[index]) return { settings: next, removedStatus: false };
    return { settings: next, removedStatus: takeSpelling(next, index, spelling) };
  }

  // The status then uses its stage's reason and next action.
  function clearStatusWording(settings, index) {
    var next = copy(settings);
    var status = (next.statuses || [])[index];
    if (status) { delete status.reason; delete status.action; }
    return next;
  }

  // Statuses whose stage is gone (only from a damaged backup): shown so they can be fixed.
  function statusesWithoutStage(settings) {
    var out = [];
    (settings.statuses || []).forEach(function (status, index) { if (!stageOf(settings, status.stage)) out.push(index); });
    return out;
  }

  // ---------- the tiles ----------

  var WHY = {
    hasStatusNames: 'Move or remove its status names first.',
    scoreRule: 'The score rule uses this stage, so it can\'t be deleted while that rule is on. You can turn the rule off in Advanced, under Special rules.'
  };

  function attrKey(key) { return ' data-key="' + esc(key) + '"'; }

  function chip(status, index, spelling, isMain) {
    var title = isMain ? '' : ' title="Another spelling of ' + esc(status.name) + '"';
    return '<li class="stage-chip' + (isMain ? ' is-main' : '') + '"' + title + '><span>' + esc(spelling) + '</span>' +
      '<button type="button" class="chip-x" data-action="chip-remove" data-status="' + index + '" data-spelling="' + esc(spelling) + '" aria-label="Remove ' + esc(spelling) + '">' +
      '<span aria-hidden="true">&times;</span></button></li>';
  }

  function chipsFor(settings, indexes) {
    return indexes.map(function (i) {
      var status = settings.statuses[i];
      return spellingsOf(status).map(function (spelling, j) { return chip(status, i, spelling, j === 0); }).join('');
    }).join('');
  }

  function indexesIn(settings, key) {
    var out = [];
    (settings.statuses || []).forEach(function (status, i) { if (status.stage === key) out.push(i); });
    return out;
  }

  function statusNames(settings, stage, view) {
    var indexes = indexesIn(settings, stage.key);
    var chips = indexes.length
      ? '<ul class="stage-chips" aria-label="Status names for ' + esc(stage.label) + '">' + chipsFor(settings, indexes) + '</ul>'
      : '<p class="stage-empty">No status names yet. Add the status from your file that means this stage.</p>';
    var typed = (view.typing || {})[stage.key] || '';
    return '<div class="stage-part"><div class="stage-label">Status names in your file</div><div class="stage-names-row">' + chips +
      '<div class="chip-add"><input class="f" type="text" data-chip-add="' + esc(stage.key) + '" aria-label="Add a status name to ' + esc(stage.label) + '" placeholder="Add a status name" value="' + esc(typed) + '">' +
      '<button type="button" class="btn btn-small" data-action="chip-add"' + attrKey(stage.key) + '>' + icon('plus', 16, '#3D4350', 2) + 'Add</button></div></div></div>';
  }

  function ownWording(settings, stage) {
    return indexesIn(settings, stage.key).filter(function (i) {
      var status = settings.statuses[i];
      return status.reason || status.action;
    }).map(function (i) {
      var status = settings.statuses[i];
      var parts = [];
      if (status.reason) parts.push('Reason: ' + esc(status.reason));
      if (status.action) parts.push('Next action: ' + esc(status.action));
      return '<div class="own-wording"><div><strong>"' + esc(status.name) + '" has its own wording.</strong> ' + parts.join(' · ') + '</div>' +
        '<button type="button" class="link" data-action="status-wording-clear" data-status="' + i + '">Use the stage\'s wording</button></div>';
    }).join('');
  }

  function wordingBox(stage, field, label, placeholder) {
    return '<label class="stage-field"><span class="stage-field-label">' + label + '</span>' +
      '<input class="f" type="text" data-stage-field="' + field + '"' + attrKey(stage.key) + ' placeholder="' + esc(placeholder) + '" value="' + esc(stage[field]) + '"></label>';
  }

  function toldPart(stage) {
    var blank = !normalize.cleanDisplay(stage.reason) || !normalize.cleanDisplay(stage.action);
    return '<div class="stage-part"><div class="stage-label">Reason and next action</div><div class="stage-told">' +
      wordingBox(stage, 'reason', 'Reason', 'Why the candidate is stuck, in a few words') +
      wordingBox(stage, 'action', 'Next action', 'What the manager should do') + '</div>' +
      (blank ? '<p class="stage-hint-warn">Fill these in. In each manager\'s email, the next action heads the list and the reason is under it.</p>' : '') + '</div>';
  }

  function limitPart(stage) {
    if (stage.closed) return '<span class="stage-closed">Closed: never stuck</span>';
    var value = stage.limitDays === null || stage.limitDays === undefined ? '' : stage.limitDays;
    return '<label class="stage-limit"><span>Stuck after</span><input class="f f-days" type="number" min="0" max="365" data-stage-field="limitDays"' + attrKey(stage.key) +
      ' aria-label="Days before a candidate in ' + esc(stage.label) + ' is stuck" value="' + esc(value) + '"><span>days</span></label>';
  }

  function moveButton(stage, dir, disabled) {
    return '<button type="button" class="icon-btn" data-action="stage-' + dir + '"' + attrKey(stage.key) +
      ' aria-label="Move ' + esc(stage.label) + ' ' + dir + '"' + (disabled ? ' disabled' : '') + '>' + icon(dir, 18, '#3D4350', 2) + '</button>';
  }

  function deleteButton(settings, stage) {
    var check = deleteCheck(settings, stage.key);
    if (check.why === 'needed') return '<span class="badge badge-closed">Always needed</span>';
    var locked = check.ok ? '' : ' aria-disabled="true" title="' + esc(WHY[check.why]) + '"';
    return '<button type="button" class="btn btn-quiet btn-small stage-delete' + (check.ok ? ' btn-danger' : '') + '" data-action="stage-delete"' + attrKey(stage.key) + locked +
      ' aria-label="Delete ' + esc(stage.label) + '">' + icon('trash', 16, check.ok ? '#9A3A0B' : '#5B6271', 2) + 'Delete</button>';
  }

  function tileNotes(settings, stage, view) {
    var why = deleteCheck(settings, stage.key).why;
    var out = '';
    if (why === 'scoreRule') out += '<p class="stage-note">' + icon('info', 16, '#1F47B0', 2) + '<span>' + esc(WHY.scoreRule) + '</span></p>';
    if (view.deleteWhy === stage.key && why === 'hasStatusNames') out += notice('warn', 'Can\'t delete this stage yet. ' + esc(WHY.hasStatusNames), 'status');
    var note = view.tileNote;
    if (note && note.key === stage.key) out += actionNote(note);
    return out;
  }

  // What the last change did, with Undo when it can be taken back.
  function actionNote(note) {
    return notice('info', esc(note.text) + (note.undo ? ' <button type="button" class="link" data-action="stage-undo">Undo</button>' : ''), 'status');
  }

  // One tile. index is its place in the list (0 is the top), count how many tiles there are.
  function stageTile(settings, stage, index, count, view) {
    var v = view || {};
    var head = '<div class="stage-head">' +
      '<span class="stage-grip" draggable="true" data-drag-stage="' + esc(stage.key) + '" title="Drag to move">' + icon('grip', 20, '#5B6271', 2.4) + '</span>' +
      '<span class="stage-num" aria-hidden="true">' + (index + 1) + '</span>' +
      '<label class="stage-name"><span class="visually-hidden">Name of stage ' + (index + 1) + '</span>' +
      '<input class="f" type="text" data-stage-field="label"' + attrKey(stage.key) + ' value="' + esc(stage.label) + '"></label>' +
      limitPart(stage) +
      '<div class="stage-tools">' + moveButton(stage, 'up', index === 0) + moveButton(stage, 'down', index === count - 1) + deleteButton(settings, stage) + '</div></div>';
    return '<li class="stage-tile' + (stage.closed ? ' is-closed' : '') + '" data-stage="' + esc(stage.key) + '">' +
      '<h3 class="visually-hidden">Stage ' + (index + 1) + ' of ' + count + ': ' + esc(stage.label) + '</h3>' + head +
      '<div class="stage-body">' + statusNames(settings, stage, v) + ownWording(settings, stage) + (stage.closed ? '' : toldPart(stage)) + tileNotes(settings, stage, v) + '</div></li>';
  }

  function orphanNotice(settings) {
    var indexes = statusesWithoutStage(settings);
    if (!indexes.length) return '';
    return notice('warn', 'These status names have no stage, so their rows go to "Needs a check". Remove them, or type them on the tile they belong to.' +
      '<ul class="stage-chips stage-chips-gap">' + chipsFor(settings, indexes) + '</ul>', 'status');
  }

  // What a change did, shown on its tile (or read out by a screen reader).
  var TEXT = {
    removed: function (name) { return '"' + name + '" removed. Rows with this status will go to "Needs a check", so no one is lost.'; },
    moved: function (name, from) { return 'Moved "' + name + '" here from "' + from + '".'; },
    alreadyHere: function (name) { return '"' + name + '" is already on this stage.'; },
    added: function (name, stage) { return 'Added "' + name + '" to ' + stage + '.'; },
    deleted: function (label) { return 'The stage "' + label + '" was deleted.'; },
    position: function (label, n, count) { return label + ' is now stage ' + n + ' of ' + count + '.'; },
    stageAdded: function (label, n, count) { return 'Added "' + label + '" as stage ' + n + ' of ' + count + '. Now add its status names.'; }
  };

  // The whole Hiring stages card. view: { typing, add, tileNote, deleteWhy, sectionNote }.
  function stagesSection(settings, view) {
    var v = view || {};
    var count = settings.stages.length;
    var tiles = settings.stages.map(function (stage, i) { return stageTile(settings, stage, i, count, v); }).join('');
    return '<section id="stages" aria-labelledby="st-title" class="card stack-16">' +
      '<div><h2 id="st-title">Hiring stages</h2>' +
      '<p class="sub sub-tight">The steps a candidate goes through, top to bottom. Each stage says when a candidate is stuck and what to do next. "Stuck after 5 days" means stuck from day 6 with no change. In the manager\'s email, the next action heads the list and the reason is under it, after "Why:".</p></div>' +
      '<p class="stage-why">' + icon('info', 18, '#1F47B0', 2) + '<span>Keep them in the order candidates move through. If one person has two records for the same job, the tool can keep the one further along. ' +
      'Drag a stage by its handle, or use the arrows.</span></p>' +
      orphanNotice(settings) + (v.sectionNote ? actionNote(v.sectionNote) : '') +
      '<ol class="stage-flow" aria-label="Hiring stages, in order">' + tiles + '</ol>' +
      '<p class="field-hint stage-safe">Removing a status name loses no one: rows with that status go to "Needs a check".</p>' +
      sv.addStageForm(v.add, settings.stages) + sv.countingRules(settings) +
      '<div id="stage-announce" class="visually-hidden" role="status" aria-live="polite"></div></section>';
  }

  return {
    uiStages: {
      addStage: addStage, setStageField: setStageField, renameStage: renameStage, moveStage: moveStage, moveStageTo: moveStageTo,
      dropAt: dropAt, dropPosition: dropPosition, deleteCheck: deleteCheck, deleteStage: deleteStage, addStatusName: addStatusName,
      removeStatusName: removeStatusName, clearStatusWording: clearStatusWording, statusesWithoutStage: statusesWithoutStage,
      indexOfStage: indexOfStage, stageName: stageName, stageTile: stageTile, stagesSection: stagesSection,
      WHY: WHY, TEXT: TEXT
    }
  };
});
