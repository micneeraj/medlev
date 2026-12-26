# Registers the daily refresh in Windows Task Scheduler. No password or secret is stored:
# the task runs as you while you are signed in. A missed run starts as soon as possible.
$node = (Get-Command node).Source
$script = Join-Path $PSScriptRoot "daily-refresh.mjs"
$hidden = Join-Path $PSScriptRoot "run-hidden.vbs"
$action = New-ScheduledTaskAction -Execute "wscript.exe" -Argument "//B `"$hidden`" `"$node`" `"$script`"" -WorkingDirectory (Split-Path $PSScriptRoot)
$triggers = @(
  (New-ScheduledTaskTrigger -Daily -At "07:00"),
  (New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME)
)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 30) -ExecutionTimeLimit (New-TimeSpan -Hours 1) -MultipleInstances IgnoreNew
$principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType Interactive
Register-ScheduledTask -TaskName "Medlev daily CDSCO refresh" -Action $action -Trigger $triggers -Settings $settings -Principal $principal -Force |
  Select-Object TaskName, State
