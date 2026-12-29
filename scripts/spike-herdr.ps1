param(
    [Parameter(Mandatory = $true)][string]$Archive,
    [Parameter(Mandatory = $true)][string]$Executable
)

$ErrorActionPreference = 'Stop'
$expectedSha256 = '453e31fdb4827b087ae0e8e596e73882fe66be0d6c9e9d27afe4a90f8b31d723'
$actualSha256 = (Get-FileHash -LiteralPath $Archive -Algorithm SHA256).Hash.ToLowerInvariant()
if ($actualSha256 -ne $expectedSha256) { throw 'hc archive hash mismatch' }

$binary = (Resolve-Path -LiteralPath $Executable).Path
$bundle = Split-Path -Parent $binary
if (-not (Test-Path -LiteralPath (Join-Path $bundle 'LICENSE')) -or
    -not (Test-Path -LiteralPath (Join-Path $bundle 'THIRD-PARTY-NOTICES\herdr-core.txt')) -or
    -not (Test-Path -LiteralPath (Join-Path $bundle 'conpty\conpty.dll'))) {
    throw 'hc bundle lacks license, notices or ConPTY dependency'
}
$version = & $binary --version
if ($LASTEXITCODE -ne 0 -or $version -ne 'hc 0.1.23') { throw 'unexpected hc version' }

$state = Join-Path $PSScriptRoot '..\src-tauri\target\hc-spike-state'
$config = Join-Path $PSScriptRoot '..\src-tauri\target\hc-spike-config'
New-Item -ItemType Directory -Force -Path $state, $config | Out-Null
$env:XDG_STATE_HOME = (Resolve-Path -LiteralPath $state).Path
$env:XDG_CONFIG_HOME = (Resolve-Path -LiteralPath $config).Path
$env:HC_SESSION = "mate-spike-$PID"
$env:HERDR_TELEMETRY = '0'
$env:DO_NOT_TRACK = '1'

try {
    $schema = & $binary schema | ConvertFrom-Json
    if ($LASTEXITCODE -ne 0 -or -not $schema.methods) { throw 'hc schema unavailable' }
    $names = @($schema.methods | ForEach-Object { $_.name })
    foreach ($method in @('hello', 'terminal.run', 'terminal.attach', 'terminal.kill', 'events.subscribe')) {
        if ($names -notcontains $method) { throw "missing hc method: $method" }
    }
    $schema | ConvertTo-Json -Depth 100 | Set-Content -Path (Join-Path $PSScriptRoot '..\src-tauri\target\hc-spike-schema.json') -Encoding utf8
    $started = & $binary run --json --bg --no-parent --no-notify --name mate-smoke --cwd $state -- cmd.exe /D /Q /K | ConvertFrom-Json
    if ($LASTEXITCODE -ne 0 -or -not $started.address) { throw 'disposable terminal did not start' }
    try {
        $terminal = & $binary get --json $started.address | ConvertFrom-Json
        if ($LASTEXITCODE -ne 0 -or $terminal.address -ne $started.address -or $terminal.state -ne 'live') {
            throw 'disposable terminal is not live'
        }
    }
    finally {
        & $binary kill --json $started.address | Out-Null
    }
    Write-Output "Verified $version, SHA-256, isolated schema and disposable terminal lifecycle."
}
finally {
    & $binary server stop | Out-Null
}
