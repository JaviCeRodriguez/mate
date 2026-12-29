$ErrorActionPreference = 'Stop'
$script = Join-Path (Split-Path -Parent $PSScriptRoot) 'mods/mate-preview/open.ps1'
$root = Join-Path $env:TEMP ('mate-preview-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $root | Out-Null
try {
    & $script -ProjectRoot $root -DryRun 2>$null
    if ($LASTEXITCODE -eq 0) { throw 'Aceptó un proyecto sin index.html.' }

    $index = Join-Path $root 'index.html'
    Set-Content -LiteralPath $index -Value '<!doctype html>'
    $result = & $script -ProjectRoot $root -DryRun
    if ($LASTEXITCODE -ne 0 -or $result -ne [System.IO.Path]::GetFullPath($index)) {
        throw 'No validó el index.html normal del proyecto.'
    }

    Remove-Item -LiteralPath $index
    New-Item -ItemType Directory -Path $index | Out-Null
    & $script -ProjectRoot $root -DryRun 2>$null
    if ($LASTEXITCODE -eq 0) { throw 'Aceptó un directorio como index.html.' }
    Write-Output 'Apertura HTML: archivo normal aceptado; ausente y directorio rechazados.'
} finally {
    Remove-Item -LiteralPath $root -Recurse -Force
}
