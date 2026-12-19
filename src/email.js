// One email per manager list: { to, subject, text, html, empty }.
// Wording and layout follow docs/mockups/04-send (text, one line per candidate)
// and 05-dana-s-email-on-a-phone (html, inline styles only, no tables).
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./dates.js'), require('./messages.js'));
  } else {
    var ns = root.StuckTool = root.StuckTool || {};
    var api = factory(ns, ns);
    for (var k in api) ns[k] = api[k];
  }
})(this, function (dates, messagesModule) {
  'use strict';

  var messages = messagesModule.messages;
  var DOT = ' · ';

  var WORDS = {
    actNow: 'Act now',
    comingUp: 'Coming up this week',
    comingUpNote: 'Not stuck yet. Each becomes stuck on the date shown if nothing changes.',
    needsCheck: 'Needs a check',
    needsCheckNote: "The tool couldn't judge these. Check them in Discovered.",
    veryOld: function (days) { return 'Waiting more than ' + days + ' days: consider closing these'; },
    hasScore: ', has a score',
    why: 'Why: '
  };

  // Colors from the phone mockup; the very-old section has no mockup, so it is neutral grey.
  var STYLE = {
    wrap: 'font-family: Inter, system-ui, sans-serif; color: #15171C; line-height: 1.45; max-width: 600px; padding: 16px 20px 24px;',
    para: 'margin: 0; font-size: 15px;',
    intro: 'margin: 0 0 14px; font-size: 15px;',
    closing: 'margin: 22px 0 0; font-size: 15px; color: #3F4552;',
    head: 'padding: 8px 12px; border-radius: 8px; font-weight: 700;',
    note: 'margin-top: 6px; font-size: 13px; color: #5B6170;',
    group: 'margin: 14px 0 0; font-size: 13px; font-weight: 600; color: #3F4552;',
    why: 'margin: 2px 0 0; font-size: 13px; color: #5B6170;',
    row: 'padding: 10px 0; border-bottom: 1px solid #EDEFF2;',
    name: 'font-weight: 600; font-size: 15px;',
    detail: 'font-size: 13px; color: #3F4552;',
    when: 'font-size: 13px; font-weight: 600;'
  };
  var COLORS = {
    actNow: { bg: '#FDEDE3', fg: '#7A2D08' },
    comingUp: { bg: '#E7EEFC', fg: '#183A91' },
    needsCheck: { bg: '#EEECF6', fg: '#3B3270' },
    veryOld: { bg: '#EEF0F3', fg: '#3F4552' }
  };

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // A value that is empty takes the space before it too: "Hi {manager_first_name}," is "Hi,".
  function fillTemplate(template, values) {
    return String(template || '').replace(/( ?)\{(\w+)\}/g, function (whole, space, key) {
      if (!Object.prototype.hasOwnProperty.call(values, key)) return whole;
      return values[key] ? space + values[key] : '';
    });
  }

  // With her name not set yet, "Reply to {office_manager_name}." becomes "Just reply to this email."
  // (the email goes out from her own account), and any other use of it reads "me".
  function closingTemplate(template, officeName) {
    if (officeName) return template;
    return String(template || '').replace(/\breply to \{office_manager_name\}/i, function (found) {
      return (found.charAt(0) === 'R' ? 'Just reply' : 'just reply') + ' to this email';
    }).replace(/\{office_manager_name\}/g, 'me');
  }

  function joinParts(parts) {
    return parts.filter(function (p) { return p; }).join(DOT);
  }

  function capitalizeFirst(text) {
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  // --- what each candidate line says ---------------------------------------

  function displayName(record) {
    return record.name || record.email || 'No name or email (row ' + record.row + ')';
  }

  function scoreShown(record) {
    return record.flags.indexOf('status-not-updated') !== -1 && record.score !== null && record.score !== undefined;
  }

  function alsoAppliedText(record, settings) {
    var show = !settings.matching || settings.matching.showAlsoApplied !== false;
    if (!show || !record.alsoApplied || !record.alsoApplied.length) return '';
    return 'also applied: ' + messages.joinAnd(record.alsoApplied);
  }

  function sinceText(record) {
    return 'since ' + dates.formatDayMonth(record.statusDate) + DOT + messages.count(record.days, 'day');
  }

  function scoreText(record) {
    return scoreShown(record) ? 'score ' + record.score : '';
  }

  // Each returns { name, text, detail, when }: the text line (Send screen layout), and the
  // html's second and third lines (phone layout).
  // withReason: the group's candidates have different reasons, so each line gives its own.
  function stuckLine(record, settings, withReason) {
    var also = alsoAppliedText(record, settings);
    var statusSince = record.status ? record.status + ' ' + sinceText(record) : sinceText(record);
    var reason = withReason ? record.reason || '' : '';
    return {
      name: displayName(record),
      text: joinParts([displayName(record), record.job, statusSince, scoreText(record), reason, also]),
      detail: joinParts([record.job, record.status, scoreText(record), reason, also]),
      when: sinceText(record)
    };
  }

  function comingUpLine(record, settings) {
    var status = record.status + (scoreShown(record) ? WORDS.hasScore : '');
    var when = 'stuck from ' + dates.formatShort(record.stuckFrom);
    var also = alsoAppliedText(record, settings);
    return {
      name: displayName(record),
      text: joinParts([displayName(record), record.job, status, when, also]),
      detail: joinParts([record.job, status, also]),
      when: when
    };
  }

  function needsCheckLine(record, settings) {
    var also = alsoAppliedText(record, settings);
    return {
      name: displayName(record),
      text: joinParts([displayName(record), record.job, record.status, record.checkReason, scoreText(record), also]),
      detail: joinParts([record.job, record.status, scoreText(record), also]),
      when: record.checkReason || ''
    };
  }

  // --- sections --------------------------------------------------------------

  // Every stuck candidate says why. When a group's candidates share one reason, it is
  // said once under the group's action; otherwise each line gives its own.
  function sharedReason(records) {
    var first = records.length ? records[0].reason || '' : '';
    return first && records.every(function (r) { return r.reason === first; }) ? first : '';
  }

  // A section is { key, title, note, groups: [{ heading, why, lines }] }.
  function buildSections(list, settings) {
    var emailSettings = settings.email || {};
    var sections = [];
    var actNowCount = 0;
    var actNowGroups = (list.actNow || []).map(function (g) {
      actNowCount += g.records.length;
      var why = sharedReason(g.records);
      return { heading: g.action, why: why, lines: g.records.map(function (r) { return stuckLine(r, settings, !why); }) };
    });
    if (actNowCount) sections.push({ key: 'actNow', title: WORDS.actNow + DOT + messages.num(actNowCount), groups: actNowGroups });

    addFlatSection(sections, 'comingUp', WORDS.comingUp, WORDS.comingUpNote,
      emailSettings.includeComingUp !== false ? list.comingUp : [], comingUpLine, settings);
    // Always included: no setting can make a candidate disappear (DEFINITION decision 17).
    addFlatSection(sections, 'needsCheck', WORDS.needsCheck, WORDS.needsCheckNote, list.needsCheck, needsCheckLine, settings);
    addFlatSection(sections, 'veryOld', WORDS.veryOld(settings.rules.considerClosingAfterDays), '',
      list.veryOld, stuckLine, settings);
    return sections;
  }

  function addFlatSection(sections, key, title, note, records, makeLine, settings) {
    if (!records || !records.length) return;
    sections.push({
      key: key,
      title: title + DOT + messages.num(records.length),
      note: note,
      groups: [{ heading: '', lines: records.map(function (r) { return makeLine(r, settings); }) }]
    });
  }

  // --- greeting --------------------------------------------------------------

  function templateValues(list, result, settings) {
    var company = settings.company || {};
    var officeName = company.officeManagerName || '';
    var managerName = list.isNoManager ? officeName : list.manager;
    return {
      as_of_date: dates.formatShort(result.asOf),
      manager_first_name: managerName.split(' ')[0],
      manager_name: managerName,
      office_manager_name: officeName,
      company_name: company.name || ''
    };
  }

  // The No manager email: "Hi Pat," then the intro, then the rest of the opening.
  // If the opening template has no "{manager_first_name}," greeting, the intro just goes first.
  // A list with only "Needs a check" keeps the greeting, and the rest says nothing is
  // waiting on a next step, since "waiting ... Longest wait first" wouldn't fit (R2-17).
  function openingParagraphs(list, settings, values, checkOnly) {
    var template = (settings.email && settings.email.opening) || '';
    var split = template.match(/^(.*?\{manager_first_name\},)\s*([\s\S]*)$/);
    var greeting = split ? fillTemplate(split[1], values) : '';
    var rest = checkOnly ? messages.checkOnlyOpening(values.as_of_date) : fillTemplate(split ? split[2] : template, values);
    if (!list.isNoManager) {
      if (!checkOnly) return [fillTemplate(template, values)];
      return [greeting ? greeting + ' ' + rest : capitalizeFirst(rest)];
    }
    var intro = messages.noManagerEmailIntro(list.jobsWithoutManager || []);
    var paragraphs = greeting ? [greeting, intro] : [intro];
    if (rest) paragraphs.push(split || checkOnly ? capitalizeFirst(rest) : rest);
    return paragraphs;
  }

  // --- rendering -------------------------------------------------------------

  function renderText(opening, sections, closing) {
    var blocks = [opening.join('\n\n')];
    sections.forEach(function (section) {
      var block = section.title;
      if (section.note) block += '\n' + section.note;
      section.groups.forEach(function (group) {
        var lines = group.lines.map(function (l) { return l.text; }).join('\n');
        var why = group.why ? '\n' + WORDS.why + group.why : '';
        block += group.heading ? '\n\n' + group.heading + why + '\n' + lines : '\n' + lines;
      });
      blocks.push(block);
    });
    if (closing) blocks.push(closing);
    return blocks.join('\n\n');
  }

  function renderHtmlLine(line, color) {
    return '<div style="' + STYLE.row + '">' +
      '<div style="' + STYLE.name + '">' + escapeHtml(line.name) + '</div>' +
      (line.detail ? '<div style="' + STYLE.detail + '">' + escapeHtml(line.detail) + '</div>' : '') +
      (line.when ? '<div style="' + STYLE.when + ' color: ' + color + ';">' + escapeHtml(line.when) + '</div>' : '') +
      '</div>';
  }

  function renderHtmlSection(section, index) {
    var color = COLORS[section.key];
    var top = index === 0 ? 18 : 22;
    var html = '<div style="margin-top: ' + top + 'px; ' + STYLE.head + ' background: ' + color.bg +
      '; color: ' + color.fg + ';">' + escapeHtml(section.title) + '</div>';
    if (section.note) html += '<div style="' + STYLE.note + '">' + escapeHtml(section.note) + '</div>';
    section.groups.forEach(function (group) {
      if (group.heading) html += '<div style="' + STYLE.group + '">' + escapeHtml(group.heading) + '</div>';
      if (group.why) html += '<div style="' + STYLE.why + '">' + escapeHtml(WORDS.why + group.why) + '</div>';
      html += group.lines.map(function (l) { return renderHtmlLine(l, color.fg); }).join('');
    });
    return html;
  }

  function renderHtml(opening, sections, closing) {
    var paragraphs = opening.map(function (p, i) {
      var style = i < opening.length - 1 ? STYLE.intro : STYLE.para;
      return '<p style="' + style + '">' + escapeHtml(p) + '</p>';
    }).join('');
    return '<div style="' + STYLE.wrap + '">' + paragraphs +
      sections.map(renderHtmlSection).join('') +
      (closing ? '<p style="' + STYLE.closing + '">' + escapeHtml(closing) + '</p>' : '') + '</div>';
  }

  function buildEmail(list, result, settings) {
    var values = templateValues(list, result, settings);
    var emailSettings = settings.email || {};
    var sections = buildSections(list, settings);
    var checkOnly = sections.length > 0 && sections.every(function (s) { return s.key === 'needsCheck'; });
    var opening = openingParagraphs(list, settings, values, checkOnly);
    // Her own list (No manager) has no closing: it would ask her to reply to herself.
    var closing = list.isNoManager ? '' : fillTemplate(closingTemplate(emailSettings.closing, values.office_manager_name), values);
    return {
      to: list.email || '',
      subject: fillTemplate(emailSettings.subject, values),
      text: renderText(opening, sections, closing),
      html: renderHtml(opening, sections, closing),
      empty: sections.length === 0
    };
  }

  return { buildEmail: buildEmail, escapeHtml: escapeHtml };
});
