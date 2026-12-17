// Deciding, for one candidate record, which stage it is in and which group it
// lands in: stuck, coming up, fine for now, needs a check or closed.
// See DEFINITION.md ("What stuck means", decisions 1 to 8) and PLAN.md 4.2.
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./normalize.js'), require('./messages.js'), require('./dates.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (normalize, messagesModule, dates) {
  'use strict';

  var messages = messagesModule.messages;
  var SCORE_STAGE = 'assessmentDone';
  var DATE_FLAGS = {
    'missing': 'date-missing',
    'unreadable': 'date-unreadable',
    'day-first-only': 'date-day-first-only',
    'month-first-only': 'date-month-first-only'
  };

  function addFlag(record, flag) {
    if (record.flags.indexOf(flag) < 0) record.flags.push(flag);
  }

  // Everything classify needs from the settings, worked out once per run.
  function buildRulebook(settings) {
    var book = {
      statusByKey: {},
      stageByKey: {},
      stageRank: {},
      scoreStages: {},
      scoreMeansDone: settings.rules.scoreMeansDone !== false,
      scoreReason: settings.rules.scoreReason || '',
      scoreAction: settings.rules.scoreAction || '',
      mode: settings.rules.countDays === 'working' ? 'working' : 'calendar',
      lookAheadDays: settings.rules.lookAheadDays,
      considerClosingAfterDays: settings.rules.considerClosingAfterDays
    };
    settings.stages.forEach(function (stage, index) {
      book.stageByKey[stage.key] = stage;
      book.stageRank[stage.key] = index;
    });
    settings.statuses.forEach(function (status) {
      [status.name].concat(status.aliases || []).forEach(function (spelling) {
        var key = normalize.normalizeKey(spelling);
        if (key && !book.statusByKey[key]) book.statusByKey[key] = status;
      });
    });
    (settings.rules.scoreStatuses || []).forEach(function (key) { book.scoreStages[key] = true; });
    return book;
  }

  // The settings status for the text in the file, or null if the tool doesn't know it.
  function matchStatus(statusText, book) {
    var key = normalize.normalizeKey(statusText);
    return key ? book.statusByKey[key] || null : null;
  }

  // Sets record.stage, reason and action; applies the score rule (DEFINITION decision 3).
  function judgeStage(entry, book) {
    var record = entry.record;
    var status = matchStatus(record.status, book);
    var stage = status && book.stageByKey[status.stage] ? status.stage : null;
    entry.statusSetting = stage ? status : null;
    // A status may override the reason and next action; otherwise its stage's are used.
    var stageSetting = stage ? book.stageByKey[stage] : null;
    record.reason = stage ? status.reason || stageSetting.reason || '' : '';
    record.action = stage ? status.action || stageSetting.action || '' : '';
    if (stage && scoreRuleApplies(stage, record.score, book)) {
      stage = SCORE_STAGE;
      record.reason = book.scoreReason;
      record.action = book.scoreAction;
      addFlag(record, 'status-not-updated');
    }
    record.stage = stage;
  }

  function scoreRuleApplies(stage, score, book) {
    return book.scoreMeansDone && book.scoreStages[stage] && score !== null && !!book.stageByKey[SCORE_STAGE];
  }

  // The reasons, in PLAN 4.2 order, why the tool can't judge this record.
  // Each is { flag, reason, aboutDate }.
  function findChecks(entry, asOf) {
    var record = entry.record;
    var checks = [];
    var reasons = messages.checkReason;
    if (!record.name && !record.email) checks.push({ flag: 'no-name-or-email', reason: reasons.noNameOrEmail() });
    if (!record.status) checks.push({ flag: 'status-missing', reason: reasons.noStatus() });
    else if (!record.stage) checks.push({ flag: 'status-unknown', reason: reasons.unknownStatus(record.status) });
    var dateCheck = findDateCheck(entry, asOf);
    if (dateCheck) checks.push(dateCheck);
    return checks;
  }

  function findDateCheck(entry, asOf) {
    var record = entry.record;
    var reasons = messages.checkReason;
    if (entry.dateProblem === 'missing') return dateCheck('missing', reasons.dateMissing());
    if (entry.dateProblem === 'unreadable') return dateCheck('unreadable', reasons.dateUnreadable(record.statusDateText));
    if (entry.dateProblem === 'day-first-only') return dateCheck('day-first-only', reasons.dateDayFirst(record.statusDateText));
    if (entry.dateProblem === 'month-first-only') return dateCheck('month-first-only', reasons.dateMonthFirst(record.statusDateText));
    if (entry.dateProblem) return dateCheck('unreadable', reasons.dateUnreadable(record.statusDateText));
    if (record.statusDate && record.statusDate > asOf) {
      return { flag: 'date-in-future', reason: reasons.dateInFuture(dates.formatShort(asOf)), aboutDate: true };
    }
    return null;
  }

  function dateCheck(problem, reason) {
    return { flag: DATE_FLAGS[problem], reason: reason, aboutDate: true };
  }

  function hasUsableDate(record, asOf) {
    return !!record.statusDate && record.statusDate <= asOf;
  }

  // Sets group, days, stuckFrom, checkReason, flags and veryOld on the record.
  function judgeGroup(entry, asOf, book) {
    var record = entry.record;
    var checks = findChecks(entry, asOf);
    checks.forEach(function (check) { addFlag(record, check.flag); });
    var stage = record.stage ? book.stageByKey[record.stage] : null;
    var cannotJudgeStatus = checks.some(function (check) { return !check.aboutDate; });

    if (stage && stage.closed === true && !cannotJudgeStatus) return markClosed(record);
    if (hasUsableDate(record, asOf)) countWait(record, stage, asOf, book);
    if (checks.length) {
      record.group = 'needsCheck';
      record.checkReason = checks[0].reason;
      return record;
    }
    record.group = groupFromWait(record, stage, asOf, book);
    record.veryOld = record.group === 'stuck' && record.days > book.considerClosingAfterDays;
    return record;
  }

  function markClosed(record) {
    record.group = 'closed';
    record.days = null;
    record.stuckFrom = null;
    record.reason = '';
    record.action = '';
    return record;
  }

  function hasLimit(stage) {
    return !!stage && typeof stage.limitDays === 'number';
  }

  function countWait(record, stage, asOf, book) {
    record.days = dates.countDays(record.statusDate, asOf, book.mode);
    record.stuckFrom = hasLimit(stage) && stage.closed !== true
      ? dates.addCountedDays(record.statusDate, stage.limitDays + 1, book.mode)
      : null;
  }

  function groupFromWait(record, stage, asOf, book) {
    if (!hasLimit(stage)) return 'fine';
    if (record.days > stage.limitDays) return 'stuck';
    return dates.daysBetween(asOf, record.stuckFrom) <= book.lookAheadDays ? 'comingUp' : 'fine';
  }

  // A row the tool failed on while judging it still lands somewhere: "Needs a check".
  function markRowUnreadable(record) {
    record.group = 'needsCheck';
    record.checkReason = messages.checkReason.rowUnreadable();
    record.veryOld = false;
    return record;
  }

  return {
    buildRulebook: buildRulebook,
    matchStatus: matchStatus,
    judgeStage: judgeStage,
    judgeGroup: judgeGroup,
    markRowUnreadable: markRowUnreadable
  };
});
