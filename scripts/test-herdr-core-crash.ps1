param([Parameter(Mandatory = $true)][string]$Executable)

# Windows-only, no agent: kill a verified isolated hc core and inspect its holder.
$ErrorActionPreference = 'Stop'
if (-not $IsWindows) { throw 'This core-crash probe currently targets Windows only' }
$binary = (Resolve-Path -LiteralPath $Executable).Path
$expected = '8694237ae5e205e4c625aa1dbb8d3eb232f4d14e8b718ef7015f276c53d0a50a'
if ((Get-FileHash -LiteralPath $binary -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expected) {
    throw 'hc executable differs from pinned Windows 0.1.23 build'
}
$base = if ($env:RUNNER_TEMP) { $env:RUNNER_TEMP } else { (Resolve-Path 'src-tauri/target').Path }
$id = [guid]::NewGuid().ToString('N')
$env:HC_SESSION = "mate-crash-$id"
$env:XDG_STATE_HOME = Join-Path $base "hc-crash-state-$id"
$env:XDG_CONFIG_HOME = Join-Path $base "hc-crash-config-$id"
$env:HERDR_TELEMETRY = '0'
$env:DO_NOT_TRACK = '1'
$address = $null
try {
    $status = & $binary server start --json | ConvertFrom-Json
    if ($LASTEXITCODE -ne 0 -or $status.version -ne '0.1.23') { throw 'isolated hc core start failed' }
    $started = & $binary run --json --bg --no-parent --no-notify --name mate-crash-check --cwd $base -- $env:ComSpec /D /Q /K | ConvertFrom-Json
    if ($LASTEXITCODE -ne 0 -or -not $started.address) { throw 'disposable shell start failed' }
    $address = $started.address
    $before = & $binary get --json $address | ConvertFrom-Json
    $status = & $binary server status --json | ConvertFrom-Json
    $coreProcess = Get-Process -Id ([int]$status.pid) -ErrorAction Stop
    if (-not $coreProcess.Path -or
        [IO.Path]::GetFullPath($coreProcess.Path) -ine [IO.Path]::GetFullPath($binary)) {
        throw 'core PID executable did not match the pinned isolated hc binary'
    }
    Stop-Process -Id $coreProcess.Id -Force
    Start-Sleep -Milliseconds 400
    $after = & $binary get --json $address | ConvertFrom-Json
    if ($LASTEXITCODE -ne 0 -or
        $after.address -ne $before.address -or
        $after.state -ne 'live' -or
        $after.pid -ne $before.pid) {
        throw 'isolated terminal was lost or relaunched after core crash'
    }
    Write-Output 'Pinned hc core crash preserved the same disposable shell PID; no relaunch observed.'
}
finally {
    if ($address) { & $binary kill --json $address | Out-Null }
    & $binary server stop --json | Out-Null
}
