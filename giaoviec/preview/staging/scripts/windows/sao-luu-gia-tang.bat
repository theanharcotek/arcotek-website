@echo off
chcp 65001 >nul
setlocal EnableExtensions
set "H=%~dp0..\"
call "%~dp0cau-hinh.bat" || exit /b 1
call "%~dp0_nap-khoa.bat" || exit /b 1
if not exist "%THU_MUC%\nhat-ky" mkdir "%THU_MUC%\nhat-ky"
set "LOG=%THU_MUC%\nhat-ky\%~n0-%DATE:~-4%%DATE:~3,2%%DATE:~0,2%.log"
echo [%DATE% %TIME%] SAO LUU GIA TANG %PROJECT% >> "%LOG%"
node "%H%sao-luu.mjs" --project %PROJECT% --kieu incr --thu-muc "%THU_MUC%" --ngan-sach-ngay %NGAN_SACH_NGAY% >> "%LOG%" 2>&1
set RC=%ERRORLEVEL%
echo [%DATE% %TIME%] ma %RC% >> "%LOG%"
node "%H%bao-cao-sao-luu.mjs" --project %PROJECT% --thu-muc "%THU_MUC%"
if not %RC%==0 (echo SAO LUU GIA TANG LOI (ma %RC%) - xem %LOG% & if not defined KHONG_DUNG pause)
exit /b %RC%
