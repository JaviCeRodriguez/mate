# Manual CI gate: pinned official 0.1.23 bytes, isolated state and disposable shells only.
$ErrorActionPreference = 'Stop'
$architecture = [System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString()
$target = if ($IsWindows -and $architecture -eq 'X64') {
    'windows-x86_64'
} elseif ($IsLinux -and $architecture -eq 'X64') {
    'linux-x86_64'
} elseif ($IsMacOS -and $architecture -eq 'Arm64') {
    'macos-aarch64'
} elseif ($IsMacOS -and $architecture -eq 'X64') {
    'macos-x86_64'
} else {
    throw "No pinned hc 0.1.23 artifact for this OS/architecture: $architecture"
}
$artifacts = @{
    'windows-x86_64' = @('453e31fdb4827b087ae0e8e596e73882fe66be0d6c9e9d27afe4a90f8b31d723', '8694237ae5e205e4c625aa1dbb8d3eb232f4d14e8b718ef7015f276c53d0a50a')
    'linux-x86_64' = @('c2779a183d8dae5183e08a3492b7fcb24e95d5da26386428365a884a9c02066d', '10efdba04b80f46be9c13a68fc28f9293084456f778f60c49f1ed0e4e6eedbee')
    'macos-aarch64' = @('42627cb9328d181b80aaa82f64e4f404fd7df12f9f8c723269d7208d5ea76d09', 'afd6f11c0ba7cc84ed69b5dd4eced3d997d72e8db2ed527b8bacc1fa5064f66d')
    'macos-x86_64' = @('e0fb56a1ed6209bfff082ad78344e2b5847fbe3122db55df355d5bbb4c2a8e33', '0827660faee1324331b96013bdf6f9aed57b5e802fd9d344ab5933c9230c0f2a')
}
$extension = if ($IsWindows) { '.zip' } else { '.tar.gz' }
$name = "herdr-core-$target$extension"
$url = "https://releases.herdr.dev/core/0.1.23/$name"
$base = if ($env:RUNNER_TEMP) { $env:RUNNER_TEMP } else { (Resolve-Path 'src-tauri/target').Path }
$bundle = Join-Path $base "mate-hc-live-$target"
New-Item -ItemType Directory -Force -Path $bundle | Out-Null
$archive = Join-Path $bundle $name
Invoke-WebRequest -Uri $url -OutFile $archive
if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash.ToLowerInvariant() -ne $artifacts[$target][0]) {
    throw 'hc 0.1.23 archive SHA-256 mismatch'
}
$extract = Join-Path $bundle 'extracted'
New-Item -ItemType Directory -Force -Path $extract | Out-Null
if ($IsWindows) {
    Expand-Archive -LiteralPath $archive -DestinationPath $extract -Force
    $binary = Join-Path $extract 'herdr-core.exe'
    $notices = Join-Path $extract 'THIRD-PARTY-NOTICES/herdr-core.txt'
    if (-not (Test-Path -LiteralPath (Join-Path $extract 'conpty/conpty.dll'))) {
        throw 'hc Windows archive lacks ConPTY dependency'
    }
} else {
    & tar -xzf $archive -C $extract herdr-core LICENSE THIRD-PARTY-NOTICES
    if ($LASTEXITCODE -ne 0) { throw 'hc archive extraction failed' }
    $binary = Join-Path $extract 'herdr-core'
    $notices = Join-Path $extract 'THIRD-PARTY-NOTICES'
}
if (-not (Test-Path -LiteralPath $binary) -or
    -not (Test-Path -LiteralPath (Join-Path $extract 'LICENSE')) -or
    -not (Test-Path -LiteralPath $notices)) {
    throw 'hc archive lacks executable, LICENSE or third-party notices'
}
if ((Get-FileHash -LiteralPath $binary -Algorithm SHA256).Hash.ToLowerInvariant() -ne $artifacts[$target][1]) {
    throw 'hc 0.1.23 executable SHA-256 mismatch'
}
$env:MATE_HC_BINARY = $binary
$env:MATE_HC_SHA256 = $artifacts[$target][1]
if ((& $binary --version) -ne 'hc 0.1.23') { throw 'hc executable version mismatch' }
& cargo test --locked --manifest-path src-tauri/Cargo.toml herdr::tests::isolated_ -- --ignored --test-threads=1
if ($LASTEXITCODE -ne 0) { throw 'isolated hc protocol tests failed' }
Write-Output "Pinned hc 0.1.23 live protocol passed on $target with disposable shells."
