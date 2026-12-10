$ErrorActionPreference = 'Stop'
$name = 'Axiom Market Desk Monitor'
$launcher = Join-Path $PSScriptRoot 'run-market-monitor.ps1'
$root = Split-Path -Parent $PSScriptRoot
$node = (Get-Command node.exe -ErrorAction Stop).Source
$windowsPowerShell = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
$windowsScript = Join-Path $env:WINDIR 'System32\wscript.exe'
$hiddenLauncher = Join-Path $PSScriptRoot 'launch-market-monitor.vbs'
$user = [Security.Principal.WindowsIdentity]::GetCurrent().Name

$installed = Get-ScheduledTask -TaskName $name -TaskPath '\' -ErrorAction SilentlyContinue
if ($installed -and -not ($installed.Actions.Arguments -like ('*' + $launcher + '*'))) {
    throw 'A different task already uses the Axiom monitor name.'
}

$arguments = '"' + $hiddenLauncher + '" "' + $windowsPowerShell + '" "' + $launcher + '" "' + $node + '"'
$action = New-ScheduledTaskAction -Execute $windowsScript -Argument $arguments -WorkingDirectory $root
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -StartWhenAvailable `
    -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) `
    -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
Register-ScheduledTask -TaskName $name -TaskPath '\' -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
if ((Get-ScheduledTask -TaskName $name -TaskPath '\').State -ne 'Running') { Start-ScheduledTask -TaskName $name -TaskPath '\' }
Get-ScheduledTask -TaskName $name -TaskPath '\' | Select-Object TaskName, State
