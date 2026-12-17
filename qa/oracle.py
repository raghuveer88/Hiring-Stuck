# An independent check of the stuck rules, written from the Settings screen only:
#   "Stuck after N days" means stuck from day N+1 with no change.
#   Coming up = not stuck yet, but stuck within the next 7 days.
#   A score in "Send Assessment" counts as "Assessment done" (2 days).
#   Count Saturdays and Sundays, or only Monday to Friday.
# It runs the command line for many "as of" dates and compares every non-duplicate row.
# Usage: python -I qa/oracle.py <file.csv> <first-as-of> <last-as-of> [calendar|working]
import csv, datetime, json, os, subprocess, sys
import openpyxl
sys.stdout.reconfigure(encoding='utf-8')

LIMITS = {'new candidate': 7, 'new': 7, 'applied': 7, 'send assessment': 7, 'assessment sent': 7,
          'assessment completed': 2, 'assessment complete': 2, 'interview requested': 2, 'interview invited': 2,
          'interview scheduled': 7, 'interview booked': 7, 'offer sent': 7, 'offer made': 7}
CLOSED = {'hired', 'rejected', 'withdrawn'}
MONTHS = {m: i + 1 for i, m in enumerate(['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'])}


def parse(s):
    s = (s or '').strip()
    if not s:
        return None
    try:
        if '-' in s and len(s) == 10:
            return datetime.date.fromisoformat(s)
        if '/' in s:
            m, d, y = s.split('/')
            return datetime.date(int(y), int(m), int(d))
        d, mon, y = s.split()
        return datetime.date(int(y), MONTHS[mon[:3].lower()], int(d))
    except Exception:
        return 'bad'


def working_days(a, b):
    """Weekdays after a, up to and including b."""
    n, d = 0, a
    while d < b:
        d += datetime.timedelta(days=1)
        if d.weekday() < 5:
            n += 1
    return n


def add_working(a, k):
    d = a
    while k > 0:
        d += datetime.timedelta(days=1)
        if d.weekday() < 5:
            k -= 1
    return d


def judge(status, date_text, score, asof, mode):
    st = ' '.join(status.split()).lower()
    if st in CLOSED:
        return ('Closed', None, None)
    if st not in LIMITS:
        return ('Needs a check', None, None)
    d = parse(date_text)
    if d is None or d == 'bad' or d > asof:
        return ('Needs a check', None, None)
    limit = LIMITS[st]
    if st in ('send assessment', 'assessment sent') and score.strip():
        limit = 2
    if mode == 'working':
        days = working_days(d, asof)
        stuck_from = add_working(d, limit + 1)
    else:
        days = (asof - d).days
        stuck_from = d + datetime.timedelta(days=limit + 1)
    if days > limit:
        cat = 'Stuck'
    elif stuck_from <= asof + datetime.timedelta(days=7):
        cat = 'Coming up this week'
    else:
        cat = 'Fine for now'
    return (cat, days, stuck_from)


def fmt(d):
    return d.strftime('%a ') + str(d.day) + d.strftime(' %b %Y')


def main():
    path, first, last = sys.argv[1], datetime.date.fromisoformat(sys.argv[2]), datetime.date.fromisoformat(sys.argv[3])
    mode = sys.argv[4] if len(sys.argv) > 4 else 'calendar'
    settings = ['--settings', 'qa/settings/weekdays-only.json'] if mode == 'working' else []
    out_root = os.path.join('out', 'qa', 'oracle', mode)
    mismatches, checked, closing = [], 0, []
    d = first
    while d <= last:
        out = os.path.join(out_root, d.isoformat())
        subprocess.run(['node', 'bin/stuck.js', path, '--as-of', d.isoformat(), '--out', out] + settings, capture_output=True)
        wb = openpyxl.load_workbook(os.path.join(out, d.isoformat(), 'all-rows.xlsx'))
        rows = list(wb.active.iter_rows(min_row=3, values_only=True))
        for r in rows:
            row_no, status, date_text, score, what, days, stuck_from = r[0], r[6] or '', r[7] or '', str(r[8] or ''), r[9], r[11], r[12]
            if what.startswith('Duplicate'):
                continue
            want_cat, want_days, want_from = judge(status, date_text, score, d, mode)
            got_cat = 'Stuck' if what.startswith('Stuck') else ('Needs a check' if what.startswith('Needs a check') else what)
            if what.startswith('Stuck a long time'):
                closing.append((d.isoformat(), row_no, days))
            checked += 1
            problems = []
            if got_cat != want_cat:
                problems.append(f'group {got_cat!r} want {want_cat!r}')
            if want_days is not None and days != want_days:
                problems.append(f'days {days} want {want_days}')
            if want_from is not None and stuck_from != fmt(want_from):
                problems.append(f'stuck from {stuck_from!r} want {fmt(want_from)!r}')
            if problems:
                mismatches.append(f'{d} row {row_no} ({status}, {date_text}, score {score!r}): ' + '; '.join(problems))
        d += datetime.timedelta(days=1)
    print(f'{mode}: checked {checked} row-days from {first} to {last}; {len(mismatches)} mismatches')
    for m in mismatches[:40]:
        print('  ' + m)
    if closing:
        smallest = min(c[2] for c in closing)
        print(f'  "consider closing" seen {len(closing)} times; smallest days waiting among them: {smallest}')


main()
