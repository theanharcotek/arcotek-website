@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion
cd /d "%~dp0"
echo ============================================================
echo  KIEM THU FIRESTORE RULES - ARCOTEK (GD 2.3.4)
echo  Chi dung project gia "demo-arcotek-*" - KHONG ket noi du an that
echo  987 phep thu cu (chinh 808 / Q1-R 104 / bao tri 48 / dong thoi 10 / chot so 17)
echo  + 26 phep thu moi GD 2.3.4 (nhat ky xoa 18 / ket noi 8) - dem rieng
echo  Chay THEO NHOM (moi nhom 1 Emulator rieng) + lap M1-M4 x10 + M4 trinh duyet neu da cai browser\
echo ============================================================
where node >nul 2>nul || (echo [LOI] Chua cai Node.js 18+ & set RC=5& goto :ket)
where java >nul 2>nul || (echo [LOI] Chua cai Java 11+ & set RC=5& goto :ket)
if not exist node_modules (
  call npm ci --ignore-scripts --no-audit --no-fund
  if errorlevel 1 (echo [LOI] npm ci that bai & set RC=5& goto :ket)
)
call npm run check
if errorlevel 1 (echo [LOI] Rules / PermModel.gs / ban sao ma web khong khop & set RC=2& goto :ket)
call node tools/kiem-tra-admin.mjs
if errorlevel 1 (echo [LOI] Con cho dung gia tri tra ve cua withSecurityRulesDisabled & set RC=2& goto :ket)
call node tools/kiem-tra-nhom.mjs
if errorlevel 1 (echo [LOI] Chia nhom phep thu sai & set RC=2& goto :ket)
call node tools/core-unit.mjs
if errorlevel 1 (echo [LOI] Kiem thu don vi loi nhan hang khong dat & set RC=1& goto :ket)
echo Tu kiem bo chay (loi co chu dich, bo qua, ngat, qua thoi gian, thieu tep, Emulator chua chay, do phu, chia nhom) ...
call npm run test:runner-selftest
if errorlevel 1 (echo [LOI] Bo chay kiem thu khong dang tin - DUNG LAI & set RC=5& goto :ket)
if exist ket-qua-tong-hop.json del ket-qua-tong-hop.json
if not defined GIT_COMMIT if exist COMMIT.txt set /p GIT_COMMIT=<COMMIT.txt
if not defined JAVA_TOOL_OPTIONS set "JAVA_TOOL_OPTIONS=-Xmx4g -Xss16m"
if exist browser\node_modules set RUN_BROWSER=1
set FIRESTORE_EMULATOR_HOST=
echo Dang chay cac nhom (moi nhom tu khoi dong Emulator rieng), lap M1-M4 x10 ...
call node tools/run-suites.mjs > ket-qua-kiem-thu.txt 2>&1
set RC=!ERRORLEVEL!
type ket-qua-kiem-thu.txt
if not exist ket-qua-tong-hop.json (echo [LOI] Thieu ket-qua-tong-hop.json & set RC=2)
if not exist lap-dong-thoi\tong-hop.json if not defined NO_REPEAT (echo [LOI] Thieu lap-dong-thoi\tong-hop.json & if !RC!==0 set RC=2)
echo.
if !RC!==0 (echo KET QUA: TAT CA DAT) else (echo KET QUA: KHONG DAT - ma !RC!)
echo Gui lai: thu muc lan-chay\ (moi nhom: TAP, do phu HTML+JSON, ket-qua-nhom.json), ket-qua-tong-hop.json, lap-dong-thoi\, ket-qua-kiem-thu.txt
goto :ket
:ket
if not defined CI pause
exit /b !RC!
