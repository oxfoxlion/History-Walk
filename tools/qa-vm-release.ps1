# Run the real prebuilt archive in a one-port, isolated temporary Docker project.
[CmdletBinding()]
param([int]$Port=18080,[switch]$Browser)
$ErrorActionPreference='Stop'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$release=Join-Path $root 'release'
$archive=Join-Path $release 'history-walk-vm.tar.gz'
$expected=((Get-Content -LiteralPath (Join-Path $release 'history-walk-vm.tar.gz.sha256') -TotalCount 1) -split ' ')[0]
$actual=(Get-FileHash -Algorithm SHA256 -LiteralPath $archive).Hash
if($actual -ine $expected){throw 'Release archive does not match checksum.'}
if(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue){throw "Port $Port is already in use."}
$uniq=[guid]::NewGuid().ToString('N').Substring(0,12)
$stage=Join-Path $release ('.qa-'+$uniq)
$bundle=Join-Path $stage 'history-walk-vm'
$project='history-walk-vm-qa-'+$uniq
$image='history-walk:vm-qa-'+$uniq
$override=Join-Path $stage 'qa.override.yaml'
$oldPort=$env:HISTORY_WALK_PORT
$oldBind=$env:HISTORY_WALK_BIND
$common=@('-p',$project,'-f',(Join-Path $bundle 'compose.yaml'),'-f',$override)
$composeCreated=$false
try {
    New-Item -ItemType Directory -Force -Path $stage | Out-Null
    & tar.exe -xzf $archive -C $stage
    if($LASTEXITCODE -ne 0){throw 'Could not unpack release archive.'}
    @"
services:
  history-walk:
    image: $image
    restart: "no"
"@ | Set-Content -LiteralPath $override -Encoding utf8NoBOM
    $env:HISTORY_WALK_PORT=[string]$Port
    $env:HISTORY_WALK_BIND='127.0.0.1'
    & docker compose @common config --quiet
    if($LASTEXITCODE -ne 0){throw 'Compose config failed.'}
    & docker compose @common build
    if($LASTEXITCODE -ne 0){throw 'Prebuilt image failed to build.'}
    $composeCreated=$true
    & docker compose @common up -d --no-build
    if($LASTEXITCODE -ne 0){throw 'Prebuilt container failed to start.'}
    $healthy=$false
    for($i=0;$i -lt 25;$i++){
        try {
            $r=Invoke-WebRequest -Uri "http://127.0.0.1:$Port/healthz" -TimeoutSec 2
            if($r.StatusCode -eq 200 -and $r.Content.Trim() -eq 'ok'){$healthy=$true;break}
        } catch {}
        Start-Sleep -Milliseconds 500
    }
    if(!$healthy){& docker compose @common logs --tail=100;throw 'Health endpoint not ready.'}
    $url="http://127.0.0.1:$Port"
    & node (Join-Path $root 'tools/verify-deployment-http.mjs') $url | Tee-Object -FilePath (Join-Path $root 'docs/docker-release-http-qa.json')
    if($LASTEXITCODE -ne 0){throw 'HTTP verification failed.'}
    if($Browser){
        Push-Location $root
        try { & node (Join-Path $root 'tools/qa-vm-browser.mjs') $url; if($LASTEXITCODE -ne 0){throw 'Production browser smoke test failed.'} } finally { Pop-Location }
    }
    $cid=(& docker compose @common ps -q history-walk).Trim()
    @(
        "Archive SHA256: $actual"
        "Test port: $url"
        (& docker compose @common port history-walk 8080)
        (& docker exec $cid nginx -t 2>&1 | Out-String)
        (& docker exec $cid nginx -v 2>&1 | Out-String)
        (& docker exec $cid wget -qO- http://127.0.0.1:8080/healthz)
        (& docker exec $cid sh -c "grep application/wasm /etc/nginx/mime.types")
        (& docker stats --no-stream --format '{{json .}}' $cid)
        ('Image bytes: '+(& docker image inspect --format '{{.Size}}' $image))
    ) | Tee-Object -FilePath (Join-Path $root 'docs/docker-release-runtime-qa.txt')
} finally {
    if($composeCreated){& docker compose @common down; if($LASTEXITCODE -ne 0){Write-Warning "QA compose cleanup failed for $project."}}
    # The image tag is randomized and belongs to this invocation only.
    & docker image inspect $image 2>$null | Out-Null
    if($LASTEXITCODE -eq 0){& docker image rm $image | Out-Null}
    if($null -eq $oldPort){Remove-Item Env:HISTORY_WALK_PORT -ErrorAction SilentlyContinue}else{$env:HISTORY_WALK_PORT=$oldPort}
    if($null -eq $oldBind){Remove-Item Env:HISTORY_WALK_BIND -ErrorAction SilentlyContinue}else{$env:HISTORY_WALK_BIND=$oldBind}
    if(Test-Path -LiteralPath $stage){
        $resolved=(Resolve-Path -LiteralPath $stage).Path
        $prefix=(Resolve-Path -LiteralPath $release).Path + [IO.Path]::DirectorySeparatorChar
        if($resolved.StartsWith($prefix,[StringComparison]::OrdinalIgnoreCase) -and (Split-Path -Leaf $resolved).StartsWith('.qa-')){
            Remove-Item -LiteralPath $resolved -Recurse -Force
        }else{throw "Refusing to remove unexpected QA directory: $resolved"}
    }
}
