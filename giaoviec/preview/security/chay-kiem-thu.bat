@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
cd /d "%~dp0"
echo ============================================================
echo  KIEM THU FIRESTORE RULES - ARCOTEK (GD 2.3.2)
echo  Chi dung project gia "demo-arcotek-*" - KHONG ket noi du an that
echo  4 bo: chinh 696 / Q1-R 104 / bao tri 48 / dong thoi 4 (715 ca cu + 137 ca moi)
echo ============================================================
where node >nul 2>nul || (echo [LOI] Chua cai Node.js 18+ & set RC=5& goto :ket)
where java >nul 2>nul || (echo [LOI] Chua cai Java 11+ & set RC=5& goto :ket)
if not exist node_modules (
  call npm ci --ignore-scripts --no-audit --no-fund
  if errorlevel 1 (echo [LOI] npm ci that bai & set RC=5& goto :ket)
)
call npm run check
if errorlevel 1 (echo [LOI] Rules hoac PermModel.gs khong khop mo hinh quyen & set RC=2& goto :ket)
echo Tu kiem bo chay (phai bat duoc loi co chu dich, bo qua, ngat, qua thoi gian, thieu tep, Emulator chua chay) ...
call npm run test:runner-selftest
if errorlevel 1 (echo [LOI] Bo chay kiem thu khong dang tin - DUNG LAI & set RC=5& goto :ket)
if exist ket-qua-tong-hop.json del ket-qua-tong-hop.json
if not defined GIT_COMMIT if exist COMMIT.txt set /p GIT_COMMIT=<COMMIT.txt
echo Dang chay Emulator va 4 bo kiem thu ...
call npx firebase emulators:exec --only firestore --project demo-arcotek "node tools/run-suites.mjs" > ket-qua-kiem-thu.txt 2>&1
set RC=!ERRORLEVEL!
type ket-qua-kiem-thu.txt
if not exist ket-qua-tong-hop.json (echo [LOI] Thieu ket-qua-tong-hop.json - Emulator khong chay hoac bi ngat & set RC=2)
for %%F in (ket-qua-kiem-thu.tap ket-qua-q1r.tap ket-qua-bao-tri.tap ket-qua-dong-thoi.tap) do if not exist %%F (echo [LOI] Thieu %%F & if !RC!==0 set RC=2)
echo.
if !RC!==0 (echo KET QUA: TAT CA DAT) else (echo KET QUA: KHONG DAT - ma !RC!)
echo Gui lai: ket-qua-tong-hop.json, 4 file .tap, bang-chung\*.rule-coverage.html, ket-qua-kiem-thu.txt
goto :ket
:ket
if not defined CI pause
exit /b !RC!
