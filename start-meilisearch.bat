@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist "tools\meilisearch\meilisearch.exe" (
    echo Khong tim thay tools\meilisearch\meilisearch.exe
    pause
    exit /b 1
)
echo Khoi dong Meilisearch (khong can Docker) tai http://127.0.0.1:7700 ...
"tools\meilisearch\meilisearch.exe" --http-addr 127.0.0.1:7700 --master-key newsup_meili_master_key_2026 --db-path "tools\meilisearch\data.ms" --env development --no-analytics
pause
