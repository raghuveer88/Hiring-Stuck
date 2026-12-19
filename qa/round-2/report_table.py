# Build section 2 of the report (one line per scenario) from plan.md and results.md.
# usage: python qa/round-2/report_table.py > out/qa-2/section2.md
import re

ISSUE = {'I1': 'R2-1', 'I4': 'R2-2', 'I15': 'R2-3', 'I14': 'R2-4', 'I2': 'R2-5', 'I3': 'R2-6',
         'I5': 'R2-7', 'I6': 'R2-8', 'I7': 'R2-9', 'I13': 'R2-10', 'I11': 'R2-11', 'I10': 'R2-12',
         'I12': 'R2-13', 'I9': 'R2-14', 'I16': 'R2-15', 'I18': 'R2-16', 'I17': 'R2-17', 'I19': 'R2-18',
         'I20': 'R2-20'}
EXTRA = {'D3': ['R2-19'], 'A6c': ['R2-14'], 'S14e': ['R2-4'], 'C5': ['R2-4'], 'E3': ['R2-17'],
         'S17': ['R2-1'], 'R17': ['R2-1'], 'O3': ['R2-5'], 'O4': ['R2-1'], 'R16': ['R2-1'],
         'T4': ['R2-3', 'R2-1'], 'S18': ['R2-9'], 'S1': ['R2-16', 'R2-18'], 'P10': ['R2-18'], 'F33': ['R2-20']}
AREAS = [('M', 'Monday job'), ('R', 'Interruptions and the sent record'), ('O', "Owner's record"),
         ('E', 'Emails and drafts'), ('F', 'File shapes'), ('P', 'People and data'),
         ('S', 'Settings'), ('A', 'Advanced settings'), ('D', 'Dates and time'),
         ('U', 'Usability and access'), ('T', 'Safety and privacy'), ('C', 'Command line')]

plan = {}
for line in open('docs/qa/round-2/plan.md', encoding='utf-8'):
    m = re.match(r'^\| ([A-Z]\d+[a-z]?) \| ([^|]+)\|', line)
    if m:
        plan[m.group(1)] = m.group(2).strip()

rows, seen = [], set()
for line in open('docs/qa/round-2/results.md', encoding='utf-8'):
    if not re.match(r'^\| [A-Z]', line) or line.startswith('| ID'):
        continue
    cells = [c.strip() for c in line.strip().strip('|').split('|')]
    sid, browser, result, notes = cells[0], cells[1], cells[2], '|'.join(cells[3:])
    if sid in seen or "(re-run)" in sid:
        continue
    seen.add(sid)
    what = plan.get(sid) or plan.get(re.sub(r'[a-z]+$', '', sid)) or ''
    if not what or sid not in plan:
        first = re.split(r'(?<=[.:])\s', notes)[0]
        what = (what + ': ' if what else '') + first
    what = what.replace('`', '')
    if len(what) > 120:
        what = what[:117].rsplit(' ', 1)[0] + '…'
    refs = [ISSUE[i] for i in re.findall(r'\b(I\d+)\b', notes) if i in ISSUE] + EXTRA.get(sid, [])
    rows.append((sid, browser, what, result, ', '.join(dict.fromkeys(refs))))

def area(sid):
    return sid.split('/')[0][0]

for key, title in AREAS:
    group = [r for r in rows if area(r[0]) == key]
    if not group:
        continue
    counts = {k: sum(1 for r in group if r[3] == k) for k in ('pass', 'partly', 'fail')}
    print(f'\n**{title}** ({len(group)}: {counts["pass"]} pass, {counts["partly"]} partly, {counts["fail"]} fail)\n')
    print('| ID | Scenario | Where | Result | Issues |')
    print('|---|---|---|---|---|')
    for sid, browser, what, result, refs in group:
        print(f'| {sid} | {what.replace("|", "/")} | {browser} | {result} | {refs} |')
total = len(rows)
print(f'\nTotal: {total} scenarios, {sum(r[3]=="pass" for r in rows)} pass, '
      f'{sum(r[3]=="partly" for r in rows)} partly, {sum(r[3]=="fail" for r in rows)} fail.')
