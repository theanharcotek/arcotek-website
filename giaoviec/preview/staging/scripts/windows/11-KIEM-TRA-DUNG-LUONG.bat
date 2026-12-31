@echo off
chcp 65001 >nul
setlocal EnableExtensions
set "H=%~dp0..\"
call "%~dp0cau-hinh.bat" || (echo [LOI] Khong doc duoc cau-hinh.bat & pause & exit /b 1)
if not exist "%THU_MUC%\nhat-ky" mkdir "%THU_MUC%\nhat-ky"
for /f %%T in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd-HHmmss"') do set "NGAY=%%T"
set "LOG=%THU_MUC%\nhat-ky\%~n0-%NGAY%.log"
title ARCOTEK - 11 KIEM TRA DUNG LUONG
powershell -NoProfile -Command "$p=(Resolve-Path '%THU_MUC%'); $d=Get-PSDrive $p.Drive.Name; $s=(Get-ChildItem -LiteralPath $p -Recurse -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum; Write-Host ('Thu muc sao luu: ' + $p); Write-Host ('Dung luong cac ban sao luu: ' + [math]::Round($s/1MB,1) + ' MB'); Write-Host ('O dia con trong: ' + [math]::Round($d.Free/1GB,1) + ' GiB / ' + [math]::Round(($d.Free+$d.Used)/1GB,1) + ' GiB'); if ($d.Free -lt 5GB) { Write-Host 'CANH BAO: o dia sap day (duoi 5 GiB)'; exit 6 }"
set RC=%ERRORLEVEL%
node "%H%windows\chay.mjs" "11 DUNG LUONG VA DU BAO" "%LOG%" "%THU_MUC%" bao-cao-sao-luu.mjs --project %PROJECT% --thu-muc "%THU_MUC%"
if not "%RC%"=="0" cmd /c exit %RC%
set RC=%ERRORLEVEL%
if not "%RC%"=="0" if not "%RC%"=="7" if not "%RC%"=="11" (echo. & echo ===== CO LOI - CUA SO SE KHONG TU DONG. Xem nhat ky: "%LOG%" ===== & pause)
if not defined KHONG_DUNG if "%RC%"=="0" (echo. & echo Nhan phim bat ky de dong. & pause >nul)
exit /b %RC%
