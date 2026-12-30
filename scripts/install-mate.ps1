param(
    [string]$ConfigRoot = (Join-Path $HOME '.config/herdr-app')
)

$ErrorActionPreference = 'Stop'
$source = Join-Path (Split-Path -Parent $PSScriptRoot) 'layouts/mate.json'
$configPath = [System.IO.Path]::GetFullPath($ConfigRoot)
$layoutDir = Join-Path $configPath 'layouts'
$destination = Join-Path $layoutDir 'mate.json'
$repoRoot = Split-Path -Parent $PSScriptRoot
$modRoot = Join-Path $configPath 'mods'
$themeRoot = Join-Path $configPath 'themes'
$themes = @('mate-claro', 'mate-oscuro', 'albiceleste-claro', 'albiceleste-oscuro')
$modules = @{
    'mate-preview' = @('mod.json', 'main.js', 'open.ps1')
    'mate-history' = @('mod.json', 'main.js', 'data.js', 'lanes.js', 'LICENSE.upstream')
    'mate-session' = @('mod.json', 'main.js', 'entry.js', 'icons/mate.svg', 'icons/folder-plus.svg', 'icons/compose.svg', 'icons/terminal.svg', 'icons/chevron-down.svg', 'icons/close.svg')
    'mate-inbox' = @('mod.json', 'main.js', 'model.js', 'tab-title.js', 'icons/search.svg', 'icons/filter.svg', 'icons/settings.svg', 'icons/archive.svg', 'icons/arrow-left.svg', 'icons/chevron-down.svg', 'icons/chevron-right.svg', 'icons/close.svg')
    'mate-compose' = @('mod.json', 'main.js', 'launch.js', 'models.js', 'icons/check.svg', 'icons/chevron-down.svg', 'icons/arrow-up.svg', 'icons/close.svg', 'icons/shield.svg')
    'mate-chat' = @('mod.json', 'main.js', 'bridge.mjs', 'protocol.js')
    'mate-tabbar' = @('mod.json', 'main.js', 'model.js', 'icons/chat.svg', 'icons/terminal.svg', 'icons/files.svg', 'icons/changes.svg', 'icons/compare.svg', 'icons/document.svg', 'icons/close.svg', 'icons/plus.svg')
    'mate-compare' = @('mod.json', 'main.js', 'model.js', 'parse.js')
    'mate-document' = @('mod.json', 'main.js', 'model.js')
}

foreach ($path in @($configPath, $layoutDir, $modRoot, $themeRoot)) {
    if (Test-Path -LiteralPath $path) {
        $item = Get-Item -LiteralPath $path -Force
        if (-not $item.PSIsContainer -or ($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint)) {
            Write-Error "La ruta de configuración no es un directorio normal: $path"
            exit 1
        }
    }
}

if (Test-Path -LiteralPath $destination) {
    Write-Error "Ya existe $destination. No se sobrescribe; conservá tu copia o elegí otro nombre."
    exit 1
}
foreach ($modName in $modules.Keys) {
    $modDestination = Join-Path $modRoot $modName
    if (Test-Path -LiteralPath $modDestination) {
        Write-Error "Ya existe $modDestination. No se sobrescribe."
        exit 1
    }
}
foreach ($themeName in $themes) {
    $themeDestination = Join-Path $themeRoot "$themeName.json"
    if (Test-Path -LiteralPath $themeDestination) {
        Write-Error "Ya existe $themeDestination. No se sobrescribe."
        exit 1
    }
}
if (-not (Test-Path -LiteralPath $source -PathType Leaf)) { throw "Falta $source" }
foreach ($themeName in $themes) {
    $themeSource = Join-Path $repoRoot "themes/$themeName.json"
    if (-not (Test-Path -LiteralPath $themeSource -PathType Leaf)) { throw "Falta $themeSource" }
}
foreach ($modName in $modules.Keys) {
    foreach ($name in $modules[$modName]) {
        $modFile = Join-Path $repoRoot "mods/$modName/$name"
        if (-not (Test-Path -LiteralPath $modFile -PathType Leaf)) { throw "Falta $modFile" }
    }
}

New-Item -ItemType Directory -Path $layoutDir -Force | Out-Null
New-Item -ItemType Directory -Path $themeRoot -Force | Out-Null
foreach ($themeName in $themes) {
    [System.IO.File]::Copy((Join-Path $repoRoot "themes/$themeName.json"), (Join-Path $themeRoot "$themeName.json"), $false)
}
foreach ($modName in $modules.Keys) {
    $modSource = Join-Path $repoRoot "mods/$modName"
    $modDestination = Join-Path $modRoot $modName
    New-Item -ItemType Directory -Path $modDestination | Out-Null
    foreach ($name in $modules[$modName]) {
        $modFile = Join-Path $modDestination $name
        $parent = Split-Path -Parent $modFile
        if (-not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Path $parent | Out-Null }
        [System.IO.File]::Copy((Join-Path $modSource $name), $modFile, $false)
    }
}
$bytes = [System.IO.File]::ReadAllBytes($source)
$stream = [System.IO.File]::Open($destination, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::Write)
try {
    $stream.Write($bytes, 0, $bytes.Length)
} finally {
    $stream.Dispose()
}
Write-Output "Layout Mate instalado en $destination"
Write-Output "Mods Mate instalados en $modRoot"
Write-Output "Temas Mate instalados en $themeRoot"
Write-Output 'Abrí Herdr y elegí Mate en Settings > Look, o cambiá de layout con Ctrl+Shift+L.'
exit 0
