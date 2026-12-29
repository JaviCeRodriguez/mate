$ErrorActionPreference = 'Stop'

$fallback = @{
    'herdr-app' = Join-Path $env:LOCALAPPDATA 'Programs/herdr-app/herdr-app.exe'
    'hc' = Join-Path $env:LOCALAPPDATA 'Programs/herdr-core/hc.exe'
}
$missing = @()
foreach ($name in @('herdr-app', 'hc')) {
    $command = Get-Command -Name $name -ErrorAction SilentlyContinue
    $available = $null -ne $command -or (Test-Path -LiteralPath $fallback[$name] -PathType Leaf)
    if (-not $available) {
        Write-Output "${name}: no encontrado en PATH"
        $missing += $name
    } else {
        Write-Output "${name}: disponible"
    }
}

if ($missing.Count -gt 0) {
    Write-Output 'Instalá Herdr desde https://herdr.dev/download/ y volvé a ejecutar este chequeo.'
    exit 1
}

Write-Output 'Binarios disponibles. Seguí la prueba manual de docs/TRY_MATE.md.'
