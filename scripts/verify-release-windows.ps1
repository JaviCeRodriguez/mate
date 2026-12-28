$ErrorActionPreference = "Stop"
$target = $env:NATIVE_TARGET
$version = $env:VERSION
if ($target -ne "x86_64-pc-windows-msvc") { throw "Unexpected target" }
$bundle = "src-tauri/target/$target/release/bundle/nsis"
$installers = @(Get-ChildItem -LiteralPath $bundle -File -Filter "*-setup.exe")
if ($installers.Count -ne 1 -or $installers[0].Length -lt 1MB) { throw "Expected one nonempty NSIS installer" }
$installer = $installers[0]
if (-not $installer.Name.Contains($version)) { throw "Installer version mismatch" }
if ((Get-AuthenticodeSignature -LiteralPath $installer.FullName).Status -ne "NotSigned") { throw "Unexpected signing status" }
$dest = Join-Path $env:RUNNER_TEMP "mate-install-test"
if (Test-Path -LiteralPath $dest) { throw "Install test directory exists" }
$proc = Start-Process -FilePath $installer.FullName -ArgumentList @("/S", "/D=$dest") -PassThru -Wait -WindowStyle Hidden
if ($proc.ExitCode -ne 0) { throw "Silent CI install failed: $($proc.ExitCode)" }
$exe = Join-Path $dest "Mate.exe"
if (-not (Test-Path -LiteralPath $exe)) { throw "Installed app binary missing" }
$bytes = [IO.File]::ReadAllBytes($exe)
$pe = [BitConverter]::ToInt32($bytes, 0x3c)
if ([BitConverter]::ToUInt16($bytes, $pe + 4) -ne 0x8664) { throw "Installed executable is not x64" }
$pv = (Get-Item -LiteralPath $exe).VersionInfo.ProductVersion
if ($pv -notin @($version, ($version -split "-", 2)[0])) { throw "Unexpected Windows product version: $pv" }
$forbidden = @(Get-ChildItem -LiteralPath $dest -Recurse -File | Where-Object { $_.Name -match '^(codex|claude)(\.exe|\.cmd)?$|^\.env($|\.)|\.(pem|key)$' })
if ($forbidden.Count -ne 0) { throw "Unexpected bundled provider binary or credential file" }
$app = Start-Process -FilePath $exe -PassThru -WindowStyle Hidden
try {
  $seen = $false
  for ($i = 0; $i -lt 40; $i++) {
    Start-Sleep -Milliseconds 500
    $app.Refresh()
    if ($app.HasExited) { throw "Installed app exited prematurely" }
    if ($app.MainWindowTitle -like "Mate*Workspace*") { $seen = $true; break }
  }
  if (-not $seen) { throw "Installed app did not open main window" }
} finally {
  if (-not $app.HasExited) {
    $null = $app.CloseMainWindow()
    if (-not $app.WaitForExit(5000)) { Stop-Process -Id $app.Id }
  }
}
New-Item -ItemType Directory -Path release-assets | Out-Null
Copy-Item -LiteralPath $installer.FullName -Destination "release-assets/Mate-$version-windows-x64-setup.exe"
Write-Output "Verified unsigned NSIS, installed x64 PE product $pv, native window opened; no bundled CLI."
