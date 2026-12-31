@echo off
chcp 65001 >nul
setlocal EnableExtensions
set "H=%~dp0..\"
call "%~dp0cau-hinh.bat" || (echo [LOI] Khong doc duoc cau-hinh.bat & pause & exit /b 1)
if not exist "%THU_MUC%\nhat-ky" mkdir "%THU_MUC%\nhat-ky"
for /f %%T in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd-HHmmss"') do set "NGAY=%%T"
set "LOG=%THU_MUC%\nhat-ky\%~n0-%NGAY%.log"
title ARCOTEK - 06 KHOI PHUC THU
call "%~dp0_nap-khoa.bat" || (pause & exit /b 1)
rem BUOC 1 (mac dinh, an toan): khoi phuc thu NGOAI TUYEN trong bo nho tu chinh tep sao luu - 0 luot doc, KHONG ghi Firestore.
node "%H%windows\chay.mjs" "06 KHOI PHUC THU (ngoai tuyen)" "%LOG%" "%THU_MUC%" khoi-phuc-thu.mjs --project %PROJECT% --thu-muc "%THU_MUC%"
set RC=%ERRORLEVEL%
rem BUOC 2 (tuy chon): khoi phuc THAT vao EMULATOR (chi khi da dat FIRESTORE_EMULATOR_HOST trong cau-hinh.bat). Khong bao gio vao production.
if not defined FIRESTORE_EMULATOR_HOST (echo. & echo [THONG TIN] Chua dat FIRESTORE_EMULATOR_HOST - bo qua khoi phuc vao Emulator. & cmd /c exit %RC% & goto :ket)
echo.
echo Se KHOI PHUC vao EMULATOR %FIRESTORE_EMULATOR_HOST%, project demo-arcotek-khoi-phuc-thu (CSDL trong, co lap).
set /p XN=Go CO de tiep tuc, phim khac de bo qua: 
if /i not "%XN%"=="CO" (cmd /c exit %RC% & goto :ket)
node "%H%windows\chay.mjs" "06 KHOI PHUC VAO EMULATOR" "%LOG%" "%THU_MUC%" khoi-phuc.mjs --project demo-arcotek-khoi-phuc-thu --thu-muc "%THU_MUC%" --che-do A --khac-project --ghi
:ket
set RC=%ERRORLEVEL%
if not "%RC%"=="0" if not "%RC%"=="7" if not "%RC%"=="11" (echo. & echo ===== CO LOI - CUA SO SE KHONG TU DONG. Xem nhat ky: "%LOG%" ===== & pause)
if not defined KHONG_DUNG if "%RC%"=="0" (echo. & echo Nhan phim bat ky de dong. & pause >nul)
exit /b %RC%
