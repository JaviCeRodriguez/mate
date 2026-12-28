param([switch]$InsideSandbox, [string]$InstallerName)
$ErrorActionPreference = 'Stop'

if (-not $InsideSandbox) {
    $repo = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
    $bundle = Join-Path $repo 'src-tauri\target\release\bundle\nsis'
    if (-not (Test-Path -LiteralPath $bundle -PathType Container)) {
        throw "NSIS bundle missing: $bundle. Run npm run tauri build -- --bundles nsis first."
    }
    $version = (Get-Content -LiteralPath (Join-Path $repo 'package.json') -Raw | ConvertFrom-Json).version
    $InstallerName = "Mate_${version}_x64-setup.exe"
    $installerPath = Join-Path $bundle $InstallerName
    if (-not (Test-Path -LiteralPath $installerPath -PathType Leaf)) { throw "Current NSIS installer missing: $installerPath" }
    $sandboxExe = Join-Path $env:WINDIR 'System32\WindowsSandbox.exe'
    if (-not (Test-Path -LiteralPath $sandboxExe)) { throw 'Windows Sandbox is unavailable. Enable the Windows Sandbox optional feature, then run npm run qa:win-installer.' }
    $template = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'windows-sandbox.wsb') -Raw
    $xml = $template.Replace('__MATE_NSIS_HOST__', [System.Security.SecurityElement]::Escape($bundle)).Replace('__MATE_QA_HOST__', [System.Security.SecurityElement]::Escape($PSScriptRoot)).Replace('__MATE_INSTALLER__', [System.Security.SecurityElement]::Escape($InstallerName))
    $config = Join-Path ([IO.Path]::GetTempPath()) ("mate-qa-{0}.wsb" -f [guid]::NewGuid())
    try {
        [IO.File]::WriteAllText($config, $xml, [Text.UTF8Encoding]::new($false))
        Write-Output "Opening Windows Sandbox with read-only bundle and QA scripts. Result appears inside the Sandbox window."
        $sandbox = Start-Process -FilePath $sandboxExe -ArgumentList "`"$config`"" -PassThru -Wait
        if ($sandbox.ExitCode -ne 0) { throw "Windows Sandbox failed to launch (exit $($sandbox.ExitCode))." }
    } finally {
        Remove-Item -LiteralPath $config -ErrorAction SilentlyContinue
    }
    return
}

$result = 'FAIL'
$installDir = 'C:\MateQaInstall'
$app = $null
function Test-WebView2Runtime {
    $keys = @(
        'HKLM:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F1E7CB42-10E0-4431-B473-FE7EAF08EBC2}',
        'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F1E7CB42-10E0-4431-B473-FE7EAF08EBC2}',
        'HKCU:\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F1E7CB42-10E0-4431-B473-FE7EAF08EBC2}'
    )
    foreach ($key in $keys) {
        if (Test-Path -LiteralPath $key) {
            $version = (Get-ItemProperty -LiteralPath $key -Name 'pv' -ErrorAction SilentlyContinue).pv
            if ($version -and $version -ne '0.0.0.0') { return $true }
        }
    }
    return $false
}
try {
    if ($InstallerName -notmatch '^Mate_[0-9A-Za-z.-]+_x64-setup\.exe$') { throw 'Invalid expected installer name from Sandbox configuration.' }
    if (-not (Test-WebView2Runtime)) {
        Write-Warning 'Microsoft Edge WebView2 Runtime is missing in the clean Sandbox; checking whether the NSIS installer provisions it.'
    } else {
        Write-Output 'WebView2 Runtime: present'
    }
    if (Test-Path -LiteralPath $installDir) { throw "Expected fresh install path, found $installDir" }
    $installerPath = Join-Path 'C:\MateQa\Bundles' $InstallerName
    if (-not (Test-Path -LiteralPath $installerPath -PathType Leaf)) { throw "Expected NSIS installer missing: $installerPath" }
    # NSIS /D must be the final argument and must not be quoted.
    $installed = Start-Process -FilePath $installerPath -ArgumentList @('/S', "/D=$installDir") -PassThru -Wait
    if ($installed.ExitCode -ne 0) { throw "NSIS install failed: $($installed.ExitCode)" }
    if (-not (Test-WebView2Runtime)) {
        throw 'Microsoft Edge WebView2 Runtime is still missing after NSIS install; GUI smoke cannot run.'
    }
    $exe = Join-Path $installDir 'Mate.exe'
    if (-not (Test-Path -LiteralPath $exe -PathType Leaf)) { throw "Mate executable missing: $exe" }
    $app = Start-Process -FilePath $exe -PassThru
    Start-Sleep -Seconds 6
    $app.Refresh()
    if ($app.HasExited) { throw "Mate exited during six-second GUI smoke test: $($app.ExitCode)" }
    Write-Output 'GUI smoke: process survived six seconds (no provider action sent)'
    $null = $app.CloseMainWindow()
    if (-not $app.WaitForExit(5000)) { Stop-Process -Id $app.Id -Force }
    $app = $null
    $uninstallers = @(Get-ChildItem -LiteralPath $installDir -File -Filter '*uninstall*.exe')
    if ($uninstallers.Count -ne 1) { throw "Expected one NSIS uninstaller in $installDir; found $($uninstallers.Count)." }
    $removed = Start-Process -FilePath $uninstallers[0].FullName -ArgumentList '/S' -PassThru -Wait
    if ($removed.ExitCode -ne 0) { throw "NSIS uninstall failed: $($removed.ExitCode)" }
    if (Test-Path -LiteralPath $installDir) { throw "Install directory remains after uninstall: $installDir" }
    $result = 'PASS'
} catch {
    Write-Error -ErrorAction Continue $_
} finally {
    if ($null -ne $app) {
        $app.Refresh()
        if (-not $app.HasExited) { Stop-Process -Id $app.Id -Force -ErrorAction SilentlyContinue }
    }
    Write-Output "Windows Sandbox installer QA: $result"
    Read-Host 'Press Enter to close this Sandbox test window'
}
if ($result -ne 'PASS') { exit 1 }
