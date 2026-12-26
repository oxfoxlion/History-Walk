# Package the already verified dist directory. No Blender/GIS/node_modules.
[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$release=Join-Path $root 'release'
$dist=Join-Path $root 'dist'
if (!(Test-Path -LiteralPath (Join-Path $dist 'index.html'))) { throw 'Build the game first with npm run build.' }
New-Item -ItemType Directory -Force -Path $release | Out-Null
$stageRoot=Join-Path $release ('.stage-'+[guid]::NewGuid().ToString('N'))
$bundle=Join-Path $stageRoot 'history-walk-vm'
$archive=Join-Path $release 'history-walk-vm.tar.gz'
try {
    New-Item -ItemType Directory -Path $bundle -Force | Out-Null
    Copy-Item -LiteralPath $dist -Destination $bundle -Recurse
    Copy-Item -LiteralPath (Join-Path $root 'deploy/Dockerfile.prebuilt') -Destination (Join-Path $bundle 'Dockerfile')
    Copy-Item -LiteralPath (Join-Path $root 'deploy/dockerignore.prebuilt') -Destination (Join-Path $bundle '.dockerignore')
    Copy-Item -LiteralPath (Join-Path $root 'compose.yaml') -Destination $bundle
    Copy-Item -LiteralPath (Join-Path $root 'nginx.conf') -Destination $bundle
    Copy-Item -LiteralPath (Join-Path $root 'DEPLOY.md') -Destination (Join-Path $bundle 'README.md')
    # Tar includes dotfiles as well. Stage the archive so a failed packaging run keeps any older release intact.
    $tempArchive=Join-Path $stageRoot 'history-walk-vm.tar.gz'
    & tar.exe -czf $tempArchive -C $stageRoot 'history-walk-vm'
    if ($LASTEXITCODE -ne 0) { throw "tar failed: $LASTEXITCODE" }
    $items=& tar.exe -tzf $tempArchive
    if ($LASTEXITCODE -ne 0 -or $items -notcontains 'history-walk-vm/dist/index.html' -or $items -notcontains 'history-walk-vm/.dockerignore' -or $items -notcontains 'history-walk-vm/dist/credits.html') { throw 'Archive validation failed.' }
    Move-Item -LiteralPath $tempArchive -Destination $archive -Force
    $hash=(Get-FileHash -Algorithm SHA256 -LiteralPath $archive).Hash.ToLowerInvariant()
    "$hash  history-walk-vm.tar.gz" | Set-Content -Encoding ascii -LiteralPath (Join-Path $release 'history-walk-vm.tar.gz.sha256')
    Get-Item -LiteralPath $archive | Select-Object FullName,Length
    Write-Output "SHA256 $hash"
} finally {
    if (Test-Path -LiteralPath $stageRoot) {
        $resolved=(Resolve-Path -LiteralPath $stageRoot).Path
        $prefix=(Resolve-Path -LiteralPath $release).Path + [IO.Path]::DirectorySeparatorChar
        if ($resolved.StartsWith($prefix,[StringComparison]::OrdinalIgnoreCase) -and (Split-Path -Leaf $resolved).StartsWith('.stage-')) {
            Remove-Item -LiteralPath $resolved -Recurse -Force
        } else { throw "Refusing to remove unexpected staging directory: $resolved" }
    }
}
