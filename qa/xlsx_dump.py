# Prints every sheet of an .xlsx the tool wrote, one row per line, cells separated by " | ".
import sys, openpyxl
sys.stdout.reconfigure(encoding="utf-8")
wb = openpyxl.load_workbook(sys.argv[1])
for ws in wb.worksheets:
    print(f'=== sheet "{ws.title}" ({ws.max_row} rows x {ws.max_column} cols)')
    for row in ws.iter_rows(values_only=True):
        print(' | '.join('' if v is None else str(v) for v in row))
