@echo off
chcp 65001 >nul
setlocal EnableExtensions
set "H=%~dp0..\"
call "%~dp0cau-hinh.bat" || (echo [LOI] Khong doc duoc cau-hinh.bat & pause & exit /b 1)
if not exist "%THU_MUC%\nhat-ky" mkdir "%THU_MUC%\nhat-ky"
for /f %%T in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd-HHmmss"') do set "NGAY=%%T"
set "LOG=%THU_MUC%\nhat-ky\%~n0-%NGAY%.log"
title ARCOTEK - 07 DOI SOAT DU LIEU
if "%~2"=="" (echo Cach dung: 07-DOI-SOAT-DU-LIEU.bat ^<project-da-khoi-phuc (Emulator / Staging)^> ^<project-nguon ^| tep-nguon.json^> & pause & exit /b 1)
if /i "%~1"=="arcotek-giaoviec" (echo TU CHOI: khong doi soat bang cach doc toan bo production - khoi phuc vao Staging roi doi soat. & pause & exit /b 2)
node "%H%windows\chay.mjs" "07 DOI SOAT DU LIEU" "%LOG%" "%THU_MUC%" doi-soat-sau-khoi-phuc.mjs --dich %1 --nguon %2
set RC=%ERRORLEVEL%
if not "%RC%"=="0" if not "%RC%"=="7" if not "%RC%"=="11" (echo. & echo ===== CO LOI - CUA SO SE KHONG TU DONG. Xem nhat ky: "%LOG%" ===== & pause)
if not defined KHONG_DUNG if "%RC%"=="0" (echo. & echo Nhan phim bat ky de dong. & pause >nul)
exit /b %RC%
