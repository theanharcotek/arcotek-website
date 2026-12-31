@echo off
chcp 65001 >nul
rem DIEN TAP MAT TOAN BO HE THONG TREN EMULATOR THAT - 2 PHIEN RIENG (GD 2.3.5). Chay trong staging\scripts. Can Java 21+, Node 22, npm ci.
setlocal
cd /d "%~dp0.."
set "OUT=%~1"
if "%OUT%"=="" set "OUT=%CD%\full-dr-emulator-out"
if not exist "%OUT%" mkdir "%OUT%"
call npx --no-install firebase emulators:exec --config full-dr\firebase.full-dr.json --project demo-arcotek-nguon --only firestore,auth "node full-dr/full-dr-emulator.mjs --pha nguon --thu-muc \"%OUT%\""
echo == Emulator nguon DA TAT - phien 2: dich moi, trong ==
call npx --no-install firebase emulators:exec --config full-dr\firebase.full-dr.json --project demo-arcotek-dich --only firestore,auth "node full-dr/full-dr-emulator.mjs --pha dich --thu-muc \"%OUT%\""
exit /b %ERRORLEVEL%
