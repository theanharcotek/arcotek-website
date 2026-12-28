@echo off
chcp 65001 >nul
setlocal EnableExtensions
set "H=%~dp0..\"
call "%~dp0cau-hinh.bat" || exit /b 1
call "%~dp0_nap-khoa.bat" || exit /b 1
rem Kiem toan ven MOI ban sao (manifest, SHA-256, chuoi, chu ky da xac minh) bang ke hoach don dep CHAY THU (khong xoa gi) + bao cao tinh trang.
node "%H%don-dep-sao-luu.mjs" --project %PROJECT% --thu-muc "%THU_MUC%"
set RC=%ERRORLEVEL%
if %RC%==9 echo [NGUY HIEM] Co ban sao loi / chuoi gay / ban ghim khong khoi phuc duoc - xem bao cao don-dep-*.json trong %THU_MUC%
node "%H%bao-cao-sao-luu.mjs" --project %PROJECT% --thu-muc "%THU_MUC%" --json "%THU_MUC%\bao-cao-gan-nhat.json"
if not %RC%==0 if not defined KHONG_DUNG pause
exit /b %RC%
