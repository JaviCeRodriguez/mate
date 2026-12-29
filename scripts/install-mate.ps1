param(
    [string]$ConfigRoot = (Join-Path $HOME '.config/herdr-app')
)

$ErrorActionPreference = 'Stop'
$source = Join-Path (Split-Path -Parent $PSScriptRoot) 'layouts/mate.json'
$configPath = [System.IO.Path]::GetFullPath($ConfigRoot)
$layoutDir = Join-Path $configPath 'layouts'
$destination = Join-Path $layoutDir 'mate.json'

foreach ($path in @($configPath, $layoutDir)) {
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

New-Item -ItemType Directory -Path $layoutDir -Force | Out-Null
$bytes = [System.IO.File]::ReadAllBytes($source)
$stream = [System.IO.File]::Open($destination, [System.IO.FileMode]::CreateNew, [System.IO.FileAccess]::Write)
try {
    $stream.Write($bytes, 0, $bytes.Length)
} finally {
    $stream.Dispose()
}
Write-Output "Layout Mate instalado en $destination"
Write-Output 'Abrí Herdr y elegí Mate en Settings > Look, o cambiá de layout con Ctrl+Shift+L.'
exit 0
