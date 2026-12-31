@echo off
chcp 65001 >nul
setlocal EnableExtensions
set "H=%~dp0..\"
call "%~dp0cau-hinh.bat" || exit /b 1
call "%~dp0_nap-khoa.bat" || exit /b 1
rem KHOI PHUC THU - mac dinh NGOAI TUYEN trong bo nho: KHONG ghi Firestore, 0 luot doc. Them /tat-ca de thu moi diem.
rem Khoi phuc that chi tu diem DA XAC MINH pham vi (xac-minh-pham-vi.json = VERIFIED). Vao Emulator / Staging (mac dinh chay thu, can --ghi): node khoi-phuc.mjs --project <staging> --che-do A --thu-muc "%THU_MUC%"
set THEM=
if /i "%~1"=="/tat-ca" set THEM=--tat-ca
node "%H%khoi-phuc-thu.mjs" --project %PROJECT% --thu-muc "%THU_MUC%" %THEM%
set RC=%ERRORLEVEL%
if not %RC%==0 (echo KHOI PHUC THU KHONG DAT ^(ma %RC%^) & if not defined KHONG_DUNG pause)
exit /b %RC%
