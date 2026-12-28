@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
rem THU SAO LUU -> KHOI PHUC tren Firestore EMULATOR (du lieu gia lap) - GD 2.3.4. KHONG dung voi du lieu that.
rem Kich ban bat buoc 200 vat tu bang cac lenh that; sai bat ky tai lieu nao -> ma khac 0.
cd /d "%~dp0"
if not exist node_modules call npm ci --ignore-scripts --no-audit --no-fund
if not defined JAVA_TOOL_OPTIONS set JAVA_TOOL_OPTIONS=-Xmx4g
call npx firebase emulators:exec --only firestore --project demo-arcotek-saoluu --config ./firebase.d07.json "node kich-ban-200.mjs"
set RC=!ERRORLEVEL!
echo KET QUA KICH BAN 200 VAT TU (Emulator): ma !RC! (0 = moi kiem tra dat)
if not defined CI pause
exit /b !RC!
