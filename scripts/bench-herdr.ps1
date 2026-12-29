param(
    [Parameter(Mandatory = $true)][string]$Executable,
    [int]$Trials = 5
)

$ErrorActionPreference = 'Stop'
if ($Trials -lt 1 -or $Trials -gt 20) { throw 'Trials must be between 1 and 20' }
$binary = (Resolve-Path -LiteralPath $Executable).Path
$expected = '8694237ae5e205e4c625aa1dbb8d3eb232f4d14e8b718ef7015f276c53d0a50a'
if ((Get-FileHash -LiteralPath $binary -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expected) {
    throw 'hc executable differs from pinned Windows 0.1.23 build'
}
if ((& $binary --version) -ne 'hc 0.1.23') { throw 'unexpected hc version' }

function Get-ProcessTreeIds([int]$RootId) {
    $snapshot = @(Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId)
    $ids = [System.Collections.Generic.HashSet[int]]::new()
    [void]$ids.Add($RootId)
    do {
        $oldCount = $ids.Count
        foreach ($process in $snapshot) {
            if ($ids.Contains([int]$process.ParentProcessId)) {
                [void]$ids.Add([int]$process.ProcessId)
            }
        }
    } while ($ids.Count -ne $oldCount)
    return @($ids)
}

$results = @()
$target = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\src-tauri\target')).Path
$shell = (Resolve-Path -LiteralPath $env:ComSpec).Path
foreach ($count in @(0, 1, 4)) {
    for ($trial = 1; $trial -le $Trials; $trial++) {
        $env:HC_SESSION = "mate-bench-$PID-$count-$trial"
        $env:XDG_STATE_HOME = Join-Path $target "bench-state-$PID-$count-$trial"
        $env:XDG_CONFIG_HOME = Join-Path $target "bench-config-$PID-$count-$trial"
        $env:HERDR_TELEMETRY = '0'
        $env:DO_NOT_TRACK = '1'
        New-Item -ItemType Directory -Force -Path $env:XDG_STATE_HOME, $env:XDG_CONFIG_HOME | Out-Null
        $addresses = @()
        try {
            $watch = [System.Diagnostics.Stopwatch]::StartNew()
            $status = & $binary server start --json | ConvertFrom-Json
            if ($LASTEXITCODE -ne 0 -or $status.version -ne '0.1.23') { throw 'hc server start failed' }
            $serverMs = $watch.Elapsed.TotalMilliseconds
            $corePid = [int]$status.pid
            for ($i = 0; $i -lt $count; $i++) {
                $name = "mate-bench-$i"
                $started = & $binary run --json --bg --no-parent --no-notify --name $name --cwd $target -- $shell /D /Q /K | ConvertFrom-Json
                if ($LASTEXITCODE -ne 0 -or -not $started.address) { throw 'disposable shell launch failed' }
                $addresses += $started.address
            }
            $readyMs = $watch.Elapsed.TotalMilliseconds
            Start-Sleep -Milliseconds 500
            $ids = @(Get-ProcessTreeIds $corePid)
            $processes = @($ids | ForEach-Object { Get-Process -Id $_ -ErrorAction SilentlyContinue })
            $private = ($processes | Measure-Object -Property PrivateMemorySize64 -Sum).Sum
            $working = ($processes | Measure-Object -Property WorkingSet64 -Sum).Sum
            $cpuBefore = ($processes | Measure-Object -Property CPU -Sum).Sum
            Start-Sleep -Seconds 1
            $cpuAfter = ($ids | ForEach-Object { Get-Process -Id $_ -ErrorAction SilentlyContinue } | Measure-Object -Property CPU -Sum).Sum
            $results += [pscustomobject]@{
                terminals = $count
                trial = $trial
                server_ms = [math]::Round($serverMs, 1)
                ready_ms = [math]::Round($readyMs, 1)
                process_count = $processes.Count
                private_mib = [math]::Round($private / 1MB, 2)
                working_set_mib = [math]::Round($working / 1MB, 2)
                idle_cpu_ms_per_s = [math]::Round(($cpuAfter - $cpuBefore) * 1000, 1)
            }
        }
        finally {
            foreach ($address in $addresses) { & $binary kill --json $address | Out-Null }
            & $binary server stop --json | Out-Null
        }
    }
}
$results | ConvertTo-Json -Depth 4
