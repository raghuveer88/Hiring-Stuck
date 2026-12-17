# Opens a CSV in a hidden Excel and saves it the ways a person would: .xlsx, .xls, CSV, CSV UTF-8, Unicode text.
# Usage: powershell -File qa/excel_save.ps1 <input.csv> <output-folder> <prefix>
param([string]$InFile, [string]$OutDir, [string]$Prefix)
$ErrorActionPreference = 'Stop'
$excel = New-Object -ComObject Excel.Application
$excel.Visible = $false
$excel.DisplayAlerts = $false
try {
  $wb = $excel.Workbooks.Open((Resolve-Path $InFile).Path)
  # Keep the Windows user's name out of the saved files.
  foreach ($p in 'Author', 'Last Author') { try { $wb.BuiltinDocumentProperties.Item($p).Value = 'QA' } catch { Write-Output ('could not set ' + $p + ': ' + $_) } }
  $wb.RemovePersonalInformation = $true
  $formats = @{ 'excel.xlsx' = 51; 'excel.xls' = 56; 'excel-csv.csv' = 6; 'excel-csv-utf8.csv' = 62; 'excel-unicode.txt' = 42 }
  foreach ($k in $formats.Keys) {
    $target = Join-Path (Resolve-Path $OutDir).Path ($Prefix + '-' + $k)
    if (Test-Path $target) { Remove-Item $target -Confirm:$false }
    $wb.SaveAs($target, $formats[$k])
    Write-Output ('saved ' + $target)
  }
  $wb.Close($false)
} finally {
  $excel.Quit()
  [System.Runtime.InteropServices.Marshal]::ReleaseComObject($excel) | Out-Null
}
