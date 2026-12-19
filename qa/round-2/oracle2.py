# My own recount of every row, written only from the rules the page states in
# Settings and Advanced (see docs/qa/round-2/plan.md). It does not read the tool's code.
#
#   python qa/round-2/oracle2.py <export.csv> <tool-spreadsheet.xlsx> --as-of 2026-11-30
#          [--day-first] [--weekdays-only] [--ahead 7] [--keep newer]
#
# Prints every row where the tool's "What happened", "Days waiting", "Stuck from" or
# "On whose list" differ from my recount, then a one-line verdict.
import csv, sys, re, datetime as dt, argparse, openpyxl, io

STAGES = [  # name, status names, stuck after N days (None = closed)
    ('New application', ['New candidate', 'New', 'Applied'], 7),
    ('Assessment sent', ['Send Assessment', 'Assessment Sent'], 7),
    ('Assessment done', ['Assessment Completed', 'Assessment Complete'], 2),
    ('Interview invited', ['Interview Requested', 'Interview Invited'], 2),
    ('Interview booked', ['Interview Scheduled', 'Interview Booked'], 7),
    ('Offer out', ['Offer Sent', 'Offer Made'], 7),
    ('On hold', ['On Hold', 'Paused'], 30),
    ('Hired', ['Hired'], None),
    ('Rejected or withdrawn', ['Rejected', 'Withdrawn'], None),
]
MONTHS = {m: i + 1 for i, m in enumerate(['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'])}
COLS = {
    'status': ['Status', 'Stage', 'Current Status'],
    'name': ['Candidate Name', 'Name', 'Full Name', 'Candidate'],
    'email': ['Email', 'Email Address', 'Candidate Email'],
    'date': ['Status Date', 'Status Changed', 'Last Status Change'],
    'manager': ['Hiring Manager', 'Manager'],
    'job': ['Job Title', 'Job', 'Position', 'Role'],
    'score': ['Assessment Score', 'Score'],
}


def norm(s):
    return re.sub(r'[^a-z0-9]', '', (s or '').lower())


def stage_of(status):
    for i, (_, names, _) in enumerate(STAGES):
        if norm(status) in [norm(n) for n in names]:
            return i
    return None


def parse_date(s, day_first):
    s = (s or '').strip()
    if not s:
        return None, 'missing'
    try:
        m = re.fullmatch(r'(\d{4})-(\d{1,2})-(\d{1,2})', s)
        if m:
            return dt.date(int(m[1]), int(m[2]), int(m[3])), None
        m = re.fullmatch(r'(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4})', s)
        if m and m[2].lower() in MONTHS:
            return dt.date(int(m[3]), MONTHS[m[2].lower()], int(m[1])), None
        m = re.fullmatch(r'(\d{1,2})/(\d{1,2})/(\d{4})', s)
        if m:
            a, b = int(m[1]), int(m[2])
            d, mo = (a, b) if day_first else (b, a)
            return dt.date(int(m[3]), mo, d), None
    except ValueError:
        return None, 'impossible'
    return None, 'unreadable'


def days_between(a, b, weekdays_only):
    if not weekdays_only:
        return (b - a).days
    n, d = 0, a
    while d < b:
        d += dt.timedelta(days=1)
        if d.weekday() < 5:
            n += 1
    return n


def add_days(a, n, weekdays_only):
    if not weekdays_only:
        return a + dt.timedelta(days=n)
    d = a
    while n > 0:
        d += dt.timedelta(days=1)
        if d.weekday() < 5:
            n -= 1
    return d


def read_rows(path):
    raw = open(path, 'rb').read()
    text = raw.decode('utf-8-sig')
    rows = list(csv.reader(io.StringIO(text)))
    head = rows[0]
    idx = {}
    for key, names in COLS.items():
        for j, h in enumerate(head):
            if norm(h) in [norm(n) for n in names]:
                idx[key] = j
                break
    out = []
    for r, row in enumerate(rows[1:], start=2):
        if not any(c.strip() for c in row):
            out.append({'row': r, 'blank': True})
            continue
        get = lambda k: (row[idx[k]].strip() if k in idx and idx[k] < len(row) else '')
        out.append({'row': r, 'raw': tuple(row), 'status': get('status'), 'name': get('name'),
                    'email': get('email'), 'date': get('date'), 'manager': get('manager'),
                    'job': get('job'), 'score': get('score')})
    return out


def recount(rows, as_of, day_first=False, weekdays_only=False, ahead=7, keep='further'):
    res = {}
    seen_raw = {}
    for x in rows:
        if x.get('blank'):
            continue
        if x['raw'] in seen_raw:
            res[x['row']] = {'what': f"Duplicate: exact copy of row {seen_raw[x['raw']]}"}
            x['aside'] = True
        else:
            seen_raw[x['raw']] = x['row']
    # same person, same job
    groups = {}
    for x in rows:
        if x.get('blank') or x.get('aside'):
            continue
        who = x['email'].lower() if x['email'] else 'name:' + x['name'].lower()
        groups.setdefault((who, x['job'].lower()), []).append(x)
    for g in groups.values():
        if len(g) < 2:
            continue
        def rank(x):
            st = stage_of(x['status'])
            d, _ = parse_date(x['date'], day_first)
            if keep == 'newer':
                return (d or dt.date.min, st if st is not None else -1)
            return (st if st is not None else -1, d or dt.date.min)
        best = max(g, key=rank)
        for x in g:
            if x is not best:
                res[x['row']] = {'what': f"Duplicate: earlier stage, row {best['row']} kept" if keep == 'further' else f"Duplicate: older record, row {best['row']} kept"}
                x['aside'] = True
    for x in rows:
        if x.get('blank') or x.get('aside'):
            continue
        st = stage_of(x['status'])
        whose = x['manager'] if x['manager'] else 'No manager (your own list)'
        if st is None:
            res[x['row']] = {'what': 'Needs a check: unknown status', 'whose': whose}
            continue
        if STAGES[st][2] is None:
            res[x['row']] = {'what': 'Closed', 'whose': 'Not on a list'}
            continue
        d, why = parse_date(x['date'], day_first)
        if d is None:
            res[x['row']] = {'what': f'Needs a check: status date {why}', 'whose': whose}
            continue
        if d > as_of:
            res[x['row']] = {'what': 'Needs a check: date after the counted-up-to date', 'whose': whose}
            continue
        limit = STAGES[st][2]
        if st == 1 and x['score']:
            limit = STAGES[2][2]
        days = days_between(d, as_of, weekdays_only)
        stuck_from = add_days(d, limit + 1, weekdays_only)
        if days > limit:
            what = 'Stuck'
        elif (stuck_from - as_of).days <= ahead:
            what = 'Coming up this week'
        else:
            what = 'Fine for now'
            whose = 'Not on a list'
        res[x['row']] = {'what': what, 'whose': whose, 'days': days,
                         'from': stuck_from.strftime('%a ') + str(stuck_from.day) + stuck_from.strftime(' %b %Y')}
    return res


def tool_rows(xlsx):
    ws = openpyxl.load_workbook(xlsx)['All rows']
    rows = list(ws.iter_rows(values_only=True))
    hi = next(i for i, r in enumerate(rows) if r and r[0] == 'Row')
    head = rows[hi]
    out = {}
    for r in rows[hi + 1:]:
        if r[0] is None:
            continue
        d = dict(zip(head, r))
        out[int(d['Row'])] = d
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('csv'); ap.add_argument('xlsx'); ap.add_argument('--as-of', required=True)
    ap.add_argument('--day-first', action='store_true'); ap.add_argument('--weekdays-only', action='store_true')
    ap.add_argument('--ahead', type=int, default=7); ap.add_argument('--keep', default='further')
    a = ap.parse_args()
    rows = read_rows(a.csv)
    mine = recount(rows, dt.date.fromisoformat(a.as_of), a.day_first, a.weekdays_only, a.ahead, a.keep)
    tool = tool_rows(a.xlsx)
    bad = 0
    for r in sorted(set(mine) | set(tool)):
        m, t = mine.get(r), tool.get(r)
        if m is None or t is None:
            print(f'row {r}: only in {"tool" if m is None else "mine"}: {t or m}'); bad += 1; continue
        diffs = []
        tw = str(t.get('What happened') or '')
        if not tw.startswith(m['what'].split(':')[0]) or (m['what'].startswith('Duplicate') and tw != m['what']):
            diffs.append(f"what: mine={m['what']!r} tool={tw!r}")
        if 'days' in m and m['what'] != 'Fine for now' and t.get('Days waiting') != m['days']:
            diffs.append(f"days: mine={m['days']} tool={t.get('Days waiting')}")
        if 'from' in m and str(t.get('Stuck from') or '') != m['from']:
            diffs.append(f"stuck from: mine={m['from']} tool={t.get('Stuck from')}")
        if 'whose' in m and m['whose'] != 'Not on a list' and str(t.get('On whose list')) != m['whose']:
            diffs.append(f"list: mine={m['whose']!r} tool={t.get('On whose list')!r}")
        if diffs:
            bad += 1
            print(f'row {r} ({t.get("Candidate")}, {t.get("Status")}, {t.get("Status date (as in the file)")}): ' + '; '.join(diffs))
    print(f'VERDICT: {len(tool)} tool rows, {len(mine)} recounted, {bad} differ')


if __name__ == '__main__':
    main()
