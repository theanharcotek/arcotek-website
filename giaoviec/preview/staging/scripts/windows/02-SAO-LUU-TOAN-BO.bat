@echo off
chcp 65001 >nul
setlocal EnableExtensions
set "H=%~dp0..\"
call "%~dp0cau-hinh.bat" || (echo [LOI] Khong doc duoc cau-hinh.bat & pause & exit /b 1)
if not exist "%THU_MUC%\nhat-ky" mkdir "%THU_MUC%\nhat-ky"
for /f %%T in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd-HHmmss"') do set "NGAY=%%T"
set "LOG=%THU_MUC%\nhat-ky\%~n0-%NGAY%.log"
title ARCOTEK - 02 SAO LUU TOAN BO
call "%~dp0_nap-khoa.bat" || (pause & exit /b 1)
rem Chu ky toan bo chia nho theo ngan sach: het ngan sach -> TAM DUNG (ma 7), chay 05-TIEP-TUC-SAO-LUU de tiep tuc. Xong -> tu dong kiem ke sau moc de xac minh.
node "%H%windows\chay.mjs" "02 SAO LUU TOAN BO" "%LOG%" "%THU_MUC%" sao-luu.mjs --project %PROJECT% --kieu full --thu-muc "%THU_MUC%" --ngan-sach %NGAN_SACH_LAN% --ngan-sach-ngay %NGAN_SACH_NGAY% --du-phong %DU_PHONG%
set RC=%ERRORLEVEL%
if "%RC%"=="0" node "%H%windows\chay.mjs" "09 KIEM KE SAU MOC (xac minh)" "%LOG%" "%THU_MUC%" sao-luu.mjs --project %PROJECT% --kieu quet-cau-truc --thu-muc "%THU_MUC%" --ngan-sach %NGAN_SACH_LAN% --ngan-sach-ngay %NGAN_SACH_NGAY% --du-phong %DU_PHONG%
cmd /c exit %RC%
set RC=%ERRORLEVEL%
if not "%RC%"=="0" if not "%RC%"=="7" if not "%RC%"=="11" (echo. & echo ===== CO LOI - CUA SO SE KHONG TU DONG. Xem nhat ky: "%LOG%" ===== & pause)
if not defined KHONG_DUNG if "%RC%"=="0" (echo. & echo Nhan phim bat ky de dong. & pause >nul)
exit /b %RC%
