# Saves test files with the real Microsoft Excel, the way the office manager would.
#   powershell -File qa/round-2/excel_save.ps1
# Writes into out/qa-2/files/excel/. Uses made-up data only.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot\..\..").Path
$out = Join-Path $root 'out\qa-2\files\excel'
New-Item -ItemType Directory -Force $out | Out-Null
$xl = New-Object -ComObject Excel.Application
$xl.Visible = $false
$xl.DisplayAlerts = $false
function Save-As($wb, $name, $format) {
    $p = Join-Path $out $name
    if (Test-Path $p) { Remove-Item $p }
    $wb.SaveAs($p, $format)
    "saved $name"
}
try {
    if (-not (Test-Path (Join-Path $out 'sample-excel-unicode.txt'))) {
    # 1. The sample, opened in Excel and saved in each format she might pick.
    $wb = $xl.Workbooks.Open((Join-Path $root 'samples\discovered-sample.csv'))
    Save-As $wb 'sample-excel.xlsx' 51          # Excel workbook
    Save-As $wb 'sample-excel-97.xls' 56        # Excel 97-2003
    Save-As $wb 'sample-excel-csv.csv' 6        # CSV (Comma delimited)
    Save-As $wb 'sample-excel-csv-utf8.csv' 62  # CSV UTF-8
    Save-As $wb 'sample-excel-unicode.txt' 42   # Unicode Text
    $wb.Close($false)
    }

    # 2. Accents, opened from UTF-8 and saved as plain "CSV (Comma delimited)" (Windows-1252).
    # Opened from UTF-8 with a byte-order mark, which Excel reads as UTF-8.
    $wb = $xl.Workbooks.Open((Join-Path $root 'out\qa-2\files\P9-accents-bom.csv'))
    Save-As $wb 'accents-excel-ansi.csv' 6
    Save-As $wb 'accents-excel-utf8.csv' 62
    Save-As $wb 'accents-excel.xlsx' 51
    $wb.Close($false)

    # 3. A workbook whose first sheet is notes; the export is on sheet 2.
    $wb = $xl.Workbooks.Open((Join-Path $root 'samples\discovered-sample.csv'))
    $notes = $wb.Worksheets.Add($wb.Worksheets.Item(1))
    $notes.Name = 'Notes'
    $notes.Cells.Item(1, 1).Value2 = 'Exported by Pat on Monday. Call Dana about the Electrician job.'
    Save-As $wb 'notes-sheet-first.xlsx' 51
    $wb.Close($false)

    # 4. Hidden rows and an autofilter showing only Dana Wu.
    $wb = $xl.Workbooks.Open((Join-Path $root 'samples\discovered-sample.csv'))
    $ws = $wb.Worksheets.Item(1)
    $ws.Range('A1:G48').AutoFilter(4, 'Dana Wu') | Out-Null
    Save-As $wb 'filtered-dana-only.xlsx' 51
    $wb.Close($false)

    # 5. Formulas, a merged title row, real date cells typed by hand, a number score.
    $wb = $xl.Workbooks.Add()
    $ws = $wb.Worksheets.Item(1)
    $h = 'Candidate Name','Email','Job Title','Hiring Manager','Status','Status Date','Assessment Score'
    for ($c = 1; $c -le 7; $c++) { $ws.Cells.Item(1, $c).Value2 = $h[$c - 1] }
    $ws.Cells.Item(2, 1).Value2 = 'Ann Ames'; $ws.Cells.Item(2, 2).Value2 = 'ann@example.com'; $ws.Cells.Item(2, 3).Value2 = 'Plumber'
    $ws.Cells.Item(2, 4).Value2 = 'Dana Wu'; $ws.Cells.Item(2, 5).Value2 = 'Offer Sent'
    $ws.Cells.Item(2, 6).Formula = '=DATE(2026,11,10)'; $ws.Cells.Item(2, 6).NumberFormat = 'd-mmm-yy'
    $ws.Cells.Item(3, 1).Formula = '="Bob "&"Burr"'; $ws.Cells.Item(3, 2).Value2 = 'bob@example.com'; $ws.Cells.Item(3, 3).Value2 = 'Plumber'
    $ws.Cells.Item(3, 4).Value2 = 'Mike Torres'; $ws.Cells.Item(3, 5).Value2 = 'New candidate'
    $ws.Cells.Item(3, 6).Value2 = 46338; $ws.Cells.Item(3, 6).NumberFormat = 'dd/mm/yyyy'
    $ws.Cells.Item(3, 7).Formula = '=40+32'
    $ws.Cells.Item(4, 1).Value2 = 'Cy Cole'; $ws.Cells.Item(4, 2).Value2 = 'cy@example.com'; $ws.Cells.Item(4, 3).Value2 = 'Roofer'
    $ws.Cells.Item(4, 4).Value2 = 'Dana Wu'; $ws.Cells.Item(4, 5).Value2 = 'Interview Scheduled'
    $ws.Cells.Item(4, 6).Value2 = 46355.75; $ws.Cells.Item(4, 6).NumberFormat = 'yyyy-mm-dd hh:mm'   # 29 Nov 2026 18:00
    $ws.Cells.Item(5, 1).Value2 = 'Dee Dot'; $ws.Cells.Item(5, 2).Value2 = 'dee@example.com'; $ws.Cells.Item(5, 3).Value2 = 'Roofer'
    $ws.Cells.Item(5, 4).Value2 = 'Dana Wu'; $ws.Cells.Item(5, 5).Value2 = 'Offer Sent'
    $ws.Cells.Item(5, 6).Formula = '=#N/A'
    Save-As $wb 'formulas-and-date-cells.xlsx' 51
    $ws.Rows.Item(1).Insert() | Out-Null
    $ws.Range('A1:G1').Merge() | Out-Null
    $ws.Cells.Item(1, 1).Value2 = 'Discovered export'
    Save-As $wb 'merged-title-row.xlsx' 51
    $wb.Close($false)

    # 6. A password-protected workbook.
    $wb = $xl.Workbooks.Open((Join-Path $root 'samples\discovered-sample.csv'))
    $p = Join-Path $out 'password.xlsx'
    if (Test-Path $p) { Remove-Item $p }
    $wb.SaveAs($p, 51, 'secret')
    'saved password.xlsx'
    $wb.Close($false)
}
finally {
    $xl.Quit()
    [System.Runtime.InteropServices.Marshal]::ReleaseComObject($xl) | Out-Null
}
