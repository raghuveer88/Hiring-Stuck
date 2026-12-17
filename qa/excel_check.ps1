# Opens a spreadsheet the tool wrote in a hidden Excel and reports what Excel sees.
# Usage: powershell -File qa/excel_check.ps1 <file.xlsx>
param([string]$File)
$ErrorActionPreference = 'Stop'
$excel = New-Object -ComObject Excel.Application
$excel.Visible = $false
$excel.DisplayAlerts = $false
try {
  $wb = $excel.Workbooks.Open((Resolve-Path $File).Path, 0, $true)
  $ws = $wb.Worksheets.Item(1)
  Write-Output ('sheets: ' + $wb.Worksheets.Count + ', used range: ' + $ws.UsedRange.Address())
  foreach ($r in 1..2) { Write-Output ('row ' + $r + ': ' + (($ws.Range("A$r", "Q$r").Value2) -join ' | ')) }
  $last = $ws.UsedRange.Rows.Count
  for ($r = 3; $r -le $last; $r++) {
    $c = $ws.Cells.Item($r, 2)
    if ($c.HasFormula -or ("$($c.Text)" -match '^[=+@-]')) { Write-Output ("row $r name cell: text='" + $c.Text + "' hasFormula=" + $c.HasFormula) }
  }
  Write-Output ('H3 (status date) value type: ' + $ws.Cells.Item(3, 8).Value2.GetType().Name + ' text=' + $ws.Cells.Item(3, 8).Text)
  Write-Output ('L3 (days) value type: ' + $(if ($ws.Cells.Item(3, 12).Value2 -ne $null) { $ws.Cells.Item(3, 12).Value2.GetType().Name } else { 'empty' }))
  Write-Output ('autofilter: ' + $ws.AutoFilterMode + ', freeze panes: ' + $excel.ActiveWindow.FreezePanes)
  $wb.Close($false)
} finally {
  $excel.Quit()
  [System.Runtime.InteropServices.Marshal]::ReleaseComObject($excel) | Out-Null
}
