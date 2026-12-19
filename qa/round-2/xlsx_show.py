# Print every sheet of an .xlsx: python qa/round-2/xlsx_show.py file.xlsx [max_rows]
import sys, openpyxl
wb = openpyxl.load_workbook(sys.argv[1])
limit = int(sys.argv[2]) if len(sys.argv) > 2 else 10**9
for ws in wb.worksheets:
    print(f'===== sheet "{ws.title}"  ({ws.max_row} rows x {ws.max_column} cols)')
    for i, row in enumerate(ws.iter_rows(values_only=False)):
        if i >= limit: print('...'); break
        vals = []
        for c in row:
            v = c.value
            if v is None: vals.append('')
            else:
                t = c.data_type
                vals.append(repr(v) if t not in ('s',) else str(v))
        print(' | '.join(vals))
