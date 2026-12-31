@echo off
chcp 65001 >nul
setlocal EnableExtensions
set "H=%~dp0..\"
call "%~dp0cau-hinh.bat" || (echo [LOI] Khong doc duoc cau-hinh.bat & pause & exit /b 1)
if not exist "%THU_MUC%\nhat-ky" mkdir "%THU_MUC%\nhat-ky"
for /f %%T in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd-HHmmss"') do set "NGAY=%%T"
set "LOG=%THU_MUC%\nhat-ky\%~n0-%NGAY%.log"
title ARCOTEK - 04 KIEM TRA BAN SAO LUU
call "%~dp0_nap-khoa.bat" || (pause & exit /b 1)
rem Kiem tep, SHA-256, chuoi toan bo + gia tang, ban ghim; KHONG doc Firestore, KHONG xoa gi (chay thu don dep).
node "%H%windows\chay.mjs" "04 KIEM TRA BAN SAO LUU" "%LOG%" "%THU_MUC%" don-dep-sao-luu.mjs --project %PROJECT% --thu-muc "%THU_MUC%"
set RC=%ERRORLEVEL%
if not "%RC%"=="0" if not "%RC%"=="7" if not "%RC%"=="11" (echo. & echo ===== CO LOI - CUA SO SE KHONG TU DONG. Xem nhat ky: "%LOG%" ===== & pause)
if not defined KHONG_DUNG if "%RC%"=="0" (echo. & echo Nhan phim bat ky de dong. & pause >nul)
exit /b %RC%
