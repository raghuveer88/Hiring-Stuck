# T3: open the tool's spreadsheet in real Excel and report any cell Excel treats as a formula.
# usage: powershell -File qa/round-2/excel_formulas.ps1 <xlsx path>
param([string]$Path)
$job = Start-Job -ArgumentList $Path -ScriptBlock {
  param($p)
  $xl = New-Object -ComObject Excel.Application
  $xl.Visible = $false; $xl.DisplayAlerts = $false
  try {
    $wb = $xl.Workbooks.Open($p, 0, $true)
    foreach ($ws in $wb.Worksheets) {
      $used = $ws.UsedRange
      $formulas = 0; $risky = @()
      foreach ($c in $used.Cells) {
        if ($c.HasFormula) { $formulas++ }
        $t = [string]$c.Text
        if ($t -match '^[=+\-@]') { $risky += ($c.Address(0,0) + ' shows "' + $t + '" formula=' + $c.HasFormula) }
      }
      "sheet " + $ws.Name + ": cells with formulas = " + $formulas
      $risky | Select-Object -First 12
    }
    $wb.Close($false)
  } catch { "Excel could not open it: " + $_.Exception.Message }
  finally { $xl.Quit(); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($xl) }
}
if (Wait-Job $job -Timeout 90) { Receive-Job $job } else { "timed out"; Stop-Job $job }
Remove-Job $job -Force
