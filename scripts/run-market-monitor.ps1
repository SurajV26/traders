param([Parameter(Mandatory)][string]$NodePath)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$state = Join-Path $root '.axiom'
New-Item -ItemType Directory -Path $state -Force | Out-Null
$entry = Join-Path $root 'server\monitor-service.js'
$worker = Start-Process -FilePath $NodePath -ArgumentList ('"' + $entry + '"') -WorkingDirectory $root -WindowStyle Hidden `
    -RedirectStandardOutput (Join-Path $state 'monitor.log') -RedirectStandardError (Join-Path $state 'monitor-error.log') -PassThru

$dashboard = $null
try { $dashboard = Invoke-RestMethod -Uri 'http://127.0.0.1:4175/api/auth/session' -TimeoutSec 2 } catch {}
if (-not $dashboard -and (Test-Path -LiteralPath (Join-Path $root 'dist\index.html')) -and
    (Test-Path -LiteralPath (Join-Path $root 'node_modules\vite\bin\vite.js'))) {
    Start-Process -FilePath $NodePath -ArgumentList @('node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4175', '--strictPort') `
        -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput (Join-Path $state 'monitor-preview.log') `
        -RedirectStandardError (Join-Path $state 'monitor-preview-error.log')
}
$worker.WaitForExit()
exit $worker.ExitCode
