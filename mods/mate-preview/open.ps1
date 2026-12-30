param(
    [Parameter(Mandatory = $true)][string]$ProjectRoot,
    [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
try {
    if (-not [System.IO.Path]::IsPathRooted($ProjectRoot)) { throw 'La carpeta del proyecto debe ser absoluta.' }
    $root = [System.IO.Path]::GetFullPath($ProjectRoot)
    $folder = Get-Item -LiteralPath $root -Force
    if (-not $folder.PSIsContainer -or ($folder.Attributes -band [System.IO.FileAttributes]::ReparsePoint)) {
        throw 'La carpeta del proyecto no es un directorio normal.'
    }
    $candidate = [System.IO.Path]::GetFullPath((Join-Path $root 'index.html'))
    $parent = [System.IO.Path]::GetDirectoryName($candidate)
    if (-not [string]::Equals($parent.TrimEnd('\', '/'), $root.TrimEnd('\', '/'), [System.StringComparison]::OrdinalIgnoreCase)) {
        throw 'El archivo está fuera de la carpeta del proyecto.'
    }
    $file = Get-Item -LiteralPath $candidate -Force
    if ($file.PSIsContainer -or ($file.Attributes -band [System.IO.FileAttributes]::ReparsePoint)) {
        throw 'index.html debe ser un archivo normal.'
    }
    if ($DryRun) { Write-Output $candidate; exit 0 }
    Start-Process -FilePath $candidate
    exit 0
} catch {
    [Console]::Error.WriteLine($_.Exception.Message)
    exit 1
}
