// Prints every message about lists already sent, for every combination of earlier sends
// (another file for the same date, this file for other dates, both) and ticks for this
// file and date: Check's notice and bar, Send's note, cards and second tick, which list
// Send opens on, the report's Lists section and the spreadsheet's top line.
// Run: node qa/sending-matrix.js > docs/evidence/sending-record-messages.txt
// The sample is counted up to Tue 1 Dec 2026, and "today" is Sat 19 Dec 2026. Earlier
// sends are stamped on their own "counted up to" day, so their times read like real ones.
const repo = process.argv[2] || require('path').join(__dirname, '..');
const engine = require(repo + '/src/index.js');
const { runSample } = require(repo + '/fixtures/run-sample.js');
const { sendLog } = require(repo + '/src/send-log.js');
const { sendView } = require(repo + '/ui/send.js');
const { checkView } = require(repo + '/ui/check.js');
const { messages } = require(repo + '/src/messages.js');
const { mergeSettings } = require(repo + '/src/settings-tools.js');
const s = mergeSettings(engine.defaultSettings, { managers: [{ name: 'Dana Wu', aliases: [], email: 'dana@x.com' }, { name: 'Mike Torres', aliases: [], email: 'mike@x.com' }] });
const AS_OF = '2026-12-01', TODAY = '2026-12-19';
const result = runSample(s, AS_OF);
const run = (fp, d, name) => ({ id: sendLog.runId(fp, d), fileName: name, asOf: d, readAt: d + 'T09:00' });
const me = run('A', AS_OF, 'export.csv');
const list = (r, who) => r.lists.find((l) => who === 'No manager' ? l.isNoManager : l.manager === who);
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const EARLIER = {
  'none': [],
  'other file, same date: Dana': [['B', AS_OF, 'export (1).csv', ['Dana Wu']]],
  'other file, same date: all 3': [['B', AS_OF, 'export (1).csv', ['Dana Wu', 'Mike Torres', 'No manager']]],
  'two other files, same date': [['B', AS_OF, 'export (1).csv', ['Dana Wu']], ['C', AS_OF, 'export (2).csv', ['Mike Torres']]],
  'same file, one other date: Dana+Mike': [['A', '2026-11-30', 'export.csv', ['Dana Wu', 'Mike Torres']]],
  'same file, two other dates (user case)': [['A', '2026-12-18', 'export.csv', ['Dana Wu']], ['A', '2026-12-19', 'export.csv', ['Mike Torres']]],
  'same file other date + other file same date': [['A', '2026-11-30', 'export.csv', ['Dana Wu']], ['B', AS_OF, 'export (1).csv', ['Mike Torres']]]
};
const TICKS = { 'no ticks': [], 'Dana ticked now': ['Dana Wu'], 'all ticked now': ['Dana Wu', 'Mike Torres', 'No manager'] };
let t = 0;
for (const [ename, runs] of Object.entries(EARLIER)) {
  for (const [tname, ticks] of Object.entries(TICKS)) {
    let log = sendLog.emptyLog();
    runs.forEach(([fp, d, name, who], i) => { const r = runSample(s, d); who.forEach((w) => { log = sendLog.markSent(log, run(fp, d, name), list(r, w), d + 'T1' + i + ':0' + (t++ % 10)); }); });
    ticks.forEach((w) => { log = sendLog.markSent(log, me, list(result, w), TODAY + 'T12:00'); });
    const sent = sendLog.sentFor(log, me.id), earlier = sendLog.earlierRelated(log, me);
    const soFar = sendView.sentSoFarText(result, s, sent, earlier);
    const check = text(checkView.checkScreen({ result, settings: s, dates: engine, asOfIsToday: false, datePicked: true, sentSoFar: soFar, view: {} }));
    const showing = sendView.firstShowing(result, s, -1, sent, earlier);
    const send = sendView.sendScreen({ result, settings: s, dates: engine, asOfIsToday: false, sent, showing, email: engine.buildEmail(result.lists[showing], result, s), status: null, toView: {}, backupTip: false, today: TODAY, earlier, sendLogProblem: '' });
    const intro = text(send.slice(send.indexOf('<div class="send-intro">'), send.indexOf('<div class="send-layout">'))).replace(/^.*?Days counted up to Tue 1 Dec 2026 ?/, '').replace(/^This file may be an old export.*?Check screen ?/, '');
    const side = text(send.slice(send.indexOf('<aside'), send.indexOf('<section class="record-card"')));
    const panel = text(send.slice(send.indexOf('<div class="panel-sent'), send.indexOf('<div id="send-status"')));
    const items = sendLog.listSending(result, s, sent, earlier);
    const report = engine.buildReport(result, s, { sent, earlier });
    const repLists = text(report.slice(report.indexOf('<h2>Lists</h2>'), report.indexOf('</table>', report.indexOf('<h2>Lists</h2>'))));
    const sheet = engine.buildSpreadsheet(result, { sent, earlier, settings: s });
    console.log('\n#### EARLIER: ' + ename + '  |  THIS RUN: ' + tname);
    console.log('CHECK notice : ' + (soFar || '(none)'));
    const bar = checkView.checkScreen({ result, settings: s, dates: engine, asOfIsToday: false, datePicked: true, sentSoFar: soFar, view: {} }).match(/action-bar-note[^>]*>([^<]*)</)[1];
    console.log('CHECK bar    : ' + text(bar));
    console.log('SEND note    : ' + (intro || '(none)'));
    console.log('SEND opens on: ' + (result.lists[showing].isNoManager ? 'No manager' : result.lists[showing].manager));
    console.log('SEND side    : ' + side);
    console.log('SEND panel   : ' + panel);
    console.log('REPORT       : ' + repLists);
    console.log('SHEET top    : ' + sheet.rows[0].slice(2).join(' // '));
  }
}
