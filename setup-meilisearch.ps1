$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

$dockerCmd = Get-Command docker -ErrorAction SilentlyContinue
$dockerExe = if ($dockerCmd) { $dockerCmd.Source } else { "D:\Docker\App\resources\bin\docker.exe" }

if (-not (Test-Path $dockerExe)) {
    Write-Error "Chua tim thay Docker CLI. Hay hoan tat cai dat Docker Desktop (D:\Docker\App) va mo Docker Desktop truoc."
}

Write-Host "1. Khoi dong Meilisearch container..." -ForegroundColor Cyan
& $dockerExe compose up -d

Write-Host "2. Doi Meilisearch san sang tai http://127.0.0.1:7700 ..." -ForegroundColor Cyan
$ready = $false
for ($i = 0; $i -lt 30; $i++) {
    try {
        $health = Invoke-RestMethod -Uri "http://127.0.0.1:7700/health" -TimeoutSec 2
        if ($health.status -eq "available") {
            $ready = $true
            break
        }
    } catch {
        Start-Sleep -Seconds 2
    }
}

if (-not $ready) {
    Write-Error "Meilisearch chua phan hoi sau 60s. Hay kiem tra 'docker compose logs meilisearch'."
}

Write-Host "3. Dong bo cau hinh chi muc va nap du lieu bai viet..." -ForegroundColor Cyan
Set-Location "$PSScriptRoot\backend"
php artisan config:clear
php artisan scout:sync-index-settings
php artisan scout:import "App\Models\Article"

Write-Host "Hoan tat! Meilisearch da san sang tai http://127.0.0.1:7700" -ForegroundColor Green
