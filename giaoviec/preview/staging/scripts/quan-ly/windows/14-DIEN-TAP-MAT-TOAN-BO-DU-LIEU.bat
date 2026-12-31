@echo off
chcp 65001 >nul
setlocal EnableExtensions
set "W=%~dp0"
set "H=%~dp0..\..\"
call "%W%_moi-truong.bat" || (pause & exit /b 1)

title ARCOTEK - 14 DIEN TAP MAT TOAN BO DU LIEU (CHI EMULATOR)
echo ====== DIEN TAP: mat toan bo he thong -^> khoi phuc vao EMULATOR TRONG MOI ======
echo Chi chay tren Firebase Emulator (Firestore + Auth). Tu choi neu khong co FIRESTORE_EMULATOR_HOST / FIREBASE_AUTH_EMULATOR_HOST.
echo Khong bao gio ghi vao he thong dang chay.
if not defined FIRESTORE_EMULATOR_HOST (echo [TU CHOI] Chua bat Emulator. Xem huong dan trong tai lieu 03-FULL-DISASTER-RECOVERY.md & pause & exit /b 2)
if not defined FIREBASE_AUTH_EMULATOR_HOST (echo [TU CHOI] Chua bat Auth Emulator. & pause & exit /b 2)
set /p XN=Go DIEN TAP de bat dau: 
if /i not "%XN%"=="DIEN TAP" (echo Da huy. & pause & exit /b 1)
node "%H%full-dr\full-dr-emulator.mjs" --thu-muc "%TEMP%\arcotek-dien-tap"
set RC=%ERRORLEVEL%
pause
exit /b %RC%
