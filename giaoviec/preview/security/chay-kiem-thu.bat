@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
echo ============================================================
echo  KIEM THU FIRESTORE RULES - ARCOTEK (ban nhap GD 2.2)
echo  Chi dung project gia "demo-arcotek" - KHONG ket noi du an that
echo ============================================================
where node >nul 2>nul || (echo [LOI] Chua cai Node.js 18+  ^(https://nodejs.org^) & pause & exit /b 1)
where java >nul 2>nul || (echo [LOI] Chua cai Java 11+  ^(https://adoptium.net^) & pause & exit /b 1)
node -v
java -version
if not exist node_modules (
  echo.
  echo Dang cai thu vien theo package-lock.json ...
  call npm ci --no-audit --no-fund || (echo [LOI] npm ci that bai & pause & exit /b 1)
)
echo.
echo Kiem tra firestore.rules khop mo hinh quyen ...
call npm run check || (pause & exit /b 1)
echo.
echo Dang chay Emulator va bo kiem thu (lan dau se tai Firestore Emulator ~60 MB) ...
call npx firebase emulators:exec --only firestore --project demo-arcotek "node --test --test-reporter=spec rules.test.mjs" > ket-qua-kiem-thu.txt 2>&1
set RC=%ERRORLEVEL%
type ket-qua-kiem-thu.txt
echo.
if %RC%==0 (echo KET QUA: TAT CA PHEP THU DAT - xem ket-qua-kiem-thu.txt) else (echo KET QUA: CO PHEP THU KHONG DAT - gui file ket-qua-kiem-thu.txt de ra soat)
pause
exit /b %RC%
