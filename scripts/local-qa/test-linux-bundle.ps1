$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..\..')).Path
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Docker CLI missing. Install/start Docker Desktop, then run npm run qa:linux-bundle.' }
& docker info --format '{{.ServerVersion}}' | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Docker daemon unavailable. Start Docker Desktop, then run npm run qa:linux-bundle.' }
$image = 'mate-linux-qa:ubuntu-24.04'
& docker build --platform linux/amd64 --file (Join-Path $PSScriptRoot 'Dockerfile.linux-qa') --tag $image $PSScriptRoot
if ($LASTEXITCODE -ne 0) { throw 'Linux QA image build failed.' }
# Only the source tree is visible to the container, read-only. Build outputs and
# dependency caches live in Docker volumes, not in the Windows checkout.
$sourceMount = "type=bind,source=$repo,target=/source,readonly"
& docker run --rm --platform linux/amd64 --mount $sourceMount `
    --mount 'type=volume,source=mate-qa-node-modules,target=/work/node_modules' `
    --mount 'type=volume,source=mate-qa-cargo-target,target=/work/src-tauri/target' `
    --mount 'type=volume,source=mate-qa-cargo-registry,target=/opt/cargo/registry' `
    --mount 'type=volume,source=mate-qa-npm-cache,target=/root/.npm' `
    $image
if ($LASTEXITCODE -ne 0) { throw "Linux installer QA failed (Docker exit $LASTEXITCODE)." }
Write-Output 'Linux Docker .deb installer QA: PASS'
