# Compact view of a tool spreadsheet: python qa/round-2/brief_rows.py file.xlsx
import sys, openpyxl
wb = openpyxl.load_workbook(sys.argv[1])
ws = wb['All rows']
rows = list(ws.iter_rows(values_only=True))
print('  top:', ' | '.join(str(c) for c in rows[0] if c))
hi = next(i for i, r in enumerate(rows) if r and r[0] == 'Row')
h = rows[hi]
want = ['Row', 'Candidate', 'Job', 'Hiring manager', 'Status', 'Status date (as in the file)', 'What happened', 'On whose list', 'Days waiting', 'Stuck from', 'Notes']
ix = [h.index(w) for w in want if w in h]
for r in rows[hi + 1:]:
    if r[0] is None: continue
    print('  ' + ' | '.join('' if r[i] is None else str(r[i])[:60] for i in ix))
