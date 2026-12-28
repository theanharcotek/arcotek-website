@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
cd /d "%~dp0"
if not exist node_modules call npm ci --ignore-scripts --no-audit --no-fund
if not defined JAVA_TOOL_OPTIONS set JAVA_TOOL_OPTIONS=-Xmx4g
call npx firebase emulators:exec --only firestore --project demo-arcotek-drill --config ./firebase.d07.json "node drill-seed.mjs --project demo-arcotek-drill && node drill-r1-r5.mjs --project demo-arcotek-drill"
set RC=!ERRORLEVEL!
echo KET QUA DIEN TAP R0-R5: ma !RC! (0 = dat) - bang chung trong drill-ket-qua\
if not defined CI pause
exit /b !RC!
