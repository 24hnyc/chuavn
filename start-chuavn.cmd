@echo off
setlocal
cd /d "%~dp0"
if /i "%~1"=="tunnel" goto tunnel
set "PORT=8097"
set "PAGODA_PUBLIC_MODE=1"
set "PAGODA_PUBLIC_ORIGIN=https://chuavn.top"
node "%~dp0server.mjs" >> "%~dp0data\chuavn-origin.log" 2>&1
exit /b %errorlevel%

:tunnel
cloudflared tunnel --config "%~dp0cloudflared-chuavn.yml" run --token-file "%~dp0data\chuavn-tunnel-token.txt" >> "%~dp0data\chuavn-connector.log" 2>&1
exit /b %errorlevel%
