@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
echo ============================================================
echo  KIEM THU FIRESTORE RULES - ARCOTEK (ban nhap GD 2.3)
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
call npx firebase emulators:exec --only firestore --project demo-arcotek "node --test --test-reporter=tap rules.test.mjs > ket-qua-kiem-thu.tap & node tools/save-coverage.mjs" > ket-qua-kiem-thu.txt 2>&1
set RC=%ERRORLEVEL%
echo.
echo Dang chay bo kiem thu Rules Q1-R (quay lui giao dien) ...
call npx firebase emulators:exec --only firestore --project demo-arcotek "node --test --test-reporter=tap rules.q1r.test.mjs > ket-qua-q1r.tap" >> ket-qua-kiem-thu.txt 2>&1
if not %ERRORLEVEL%==0 set RC=1
type ket-qua-kiem-thu.txt
findstr /b /c:"# pass" /c:"# fail" ket-qua-kiem-thu.tap ket-qua-q1r.tap
echo.
if %RC%==0 (echo KET QUA: TAT CA PHEP THU DAT - gui 3 file: ket-qua-kiem-thu.tap, ket-qua-q1r.tap, bang-chung\rule-coverage.html) else (echo KET QUA: CO PHEP THU KHONG DAT - gui ket-qua-kiem-thu.tap, ket-qua-q1r.tap, bang-chung\rule-coverage.html de ra soat)
pause
exit /b %RC%
