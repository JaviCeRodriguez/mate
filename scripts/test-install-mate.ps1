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
foreach ($mod in @(@{ name = 'mate-preview'; files = @('mod.json', 'main.js', 'open.ps1') }, @{ name = 'mate-history'; files = @('mod.json', 'main.js', 'data.js', 'lanes.js', 'LICENSE.upstream') }, @{ name = 'mate-session'; files = @('mod.json', 'main.js', 'entry.js', 'icons/mate.svg', 'icons/folder-plus.svg', 'icons/compose.svg', 'icons/terminal.svg', 'icons/chevron-down.svg', 'icons/close.svg') }, @{ name = 'mate-inbox'; files = @('mod.json', 'main.js', 'model.js', 'icons/search.svg', 'icons/filter.svg', 'icons/settings.svg', 'icons/archive.svg') }, @{ name = 'mate-compose'; files = @('mod.json', 'main.js', 'launch.js', 'icons/shield.svg') }, @{ name = 'mate-tabbar'; files = @('mod.json', 'main.js') }, @{ name = 'mate-compare'; files = @('mod.json', 'main.js', 'model.js') }, @{ name = 'mate-document'; files = @('mod.json', 'main.js', 'model.js') })) {
    foreach ($name in $mod.files) {
        if (-not (Test-Path -LiteralPath (Join-Path $config "mods/$($mod.name)/$name") -PathType Leaf)) {
            throw "Falta el archivo $name del mod $($mod.name)."
        }
    }
}
foreach ($name in @('mate-claro', 'mate-oscuro', 'albiceleste-claro', 'albiceleste-oscuro')) {
    if (-not (Test-Path -LiteralPath (Join-Path $config "themes/$name.json") -PathType Leaf)) {
        throw "Falta el tema $name."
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

$configWithTheme = Join-Path $sandbox ([guid]::NewGuid().ToString('N'))
$themeDir = Join-Path $configWithTheme 'themes'
New-Item -ItemType Directory -Path $themeDir -Force | Out-Null
$theme = Join-Path $themeDir 'mate-claro.json'
Set-Content -LiteralPath $theme -Value 'tema del usuario'
$failed = $false
try {
    & (Join-Path $PSScriptRoot 'install-mate.ps1') -ConfigRoot $configWithTheme 2>$null
    $failed = $LASTEXITCODE -ne 0
} catch {
    $failed = $true
}
if (-not $failed -or (Get-Content -LiteralPath $theme -Raw).Trim() -ne 'tema del usuario' -or
    (Test-Path -LiteralPath (Join-Path $configWithTheme 'layouts/mate.json'))) {
    throw 'El instalador debió rechazar un tema existente antes de escribir.'
}

Write-Output 'Instalador Mate: instalación y rechazo de sobrescritura correctos.'
