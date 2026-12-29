$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
$sandbox = Join-Path $repoRoot 'web/dist/install-test'
$config = Join-Path $sandbox ([guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $config -Force | Out-Null

& (Join-Path $PSScriptRoot 'install-mate.ps1') -ConfigRoot $config
if ($LASTEXITCODE -ne 0) { throw 'La instalación de prueba falló.' }

$installed = Join-Path $config 'layouts/mate.json'
if (-not (Test-Path -LiteralPath $installed -PathType Leaf)) { throw 'Falta el layout instalado.' }
$original = Get-Content -LiteralPath $installed -Raw
if ($original -notmatch '"title": "Mate"') { throw 'No se instaló el layout Mate.' }
foreach ($name in @('mod.json', 'main.js', 'open.ps1')) {
    if (-not (Test-Path -LiteralPath (Join-Path $config "mods/mate-preview/$name") -PathType Leaf)) {
        throw "Falta el archivo $name del mod."
    }
}

Set-Content -LiteralPath $installed -Value 'configuración del usuario'
$failed = $false
try {
    & (Join-Path $PSScriptRoot 'install-mate.ps1') -ConfigRoot $config 2>$null
    $failed = $LASTEXITCODE -ne 0
} catch {
    $failed = $true
}
if (-not $failed) { throw 'La instalación sobre un archivo existente debió fallar.' }
if ((Get-Content -LiteralPath $installed -Raw).Trim() -ne 'configuración del usuario') {
    throw 'Se sobrescribió el archivo existente.'
}

Write-Output 'Instalador Mate: instalación y rechazo de sobrescritura correctos.'
