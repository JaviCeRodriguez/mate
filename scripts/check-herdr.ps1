$ErrorActionPreference = 'Stop'

$missing = @()
foreach ($name in @('herdr-app', 'hc')) {
    $command = Get-Command -Name $name -ErrorAction SilentlyContinue
    if ($null -eq $command) {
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

Write-Output 'Binarios disponibles. La prueba manual de persistencia sigue pendiente.'
