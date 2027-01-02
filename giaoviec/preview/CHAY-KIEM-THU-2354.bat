@echo off
chcp 65001 >nul
rem ARCOTEK GD 2.3.5.4 - CHAY KIEM THU (Windows). Du lieu gia, project demo-* - khong cham production.
rem   CHAY-KIEM-THU-2354.bat            -> hoi quy KHONG can Emulator (bo .sh can Git Bash; bo node chay truc tiep)
rem   CHAY-KIEM-THU-2354.bat emulator   -> E1-E5, KB200, MIX, LEGACY tren Firebase Emulator (can Java 21+)
setlocal
cd /d "%~dp0"
if not exist security\node_modules ( pushd security & call npm ci --no-audit --no-fund & popd )
if not exist staging\scripts\node_modules ( pushd staging\scripts & call npm ci --no-audit --no-fund & popd )
if /i "%~1"=="emulator" ( call staging\scripts\qa-emulator\chay-e-2354.bat %2 %3 %4 %5 %6 %7 & exit /b %ERRORLEVEL% )
set "OUT=%CD%\ket-qua-hoi-quy-2354"
if not exist "%OUT%" mkdir "%OUT%"
set RC=0
pushd staging\scripts
for %%T in (tai-chinh\bang-chung-tests.mjs full-dr\mat-tep-drive-tests.mjs quan-ly\xac-minh-lich-tests.mjs ..\..\security\tools\tai-hien-p1.mjs ..\..\security\tools\kiem-vi-phan-tat-ca.mjs khoi-phuc-ngan-sach-tests.mjs va-chuoi-tests.mjs tai-chinh\mix-tests.mjs tai-chinh\gia-tri-tests.mjs tai-chinh\nghiep-vu-tests.mjs tai-chinh\quyen-tests.mjs khoa-tests.mjs xac-minh-tests.mjs luu-tru\luu-tru-tests.mjs tai-chinh\tai-chinh-tests.mjs full-dr\full-dr-sim.mjs auth\auth-tests.mjs kiem-nhom-tests.mjs quan-ly\quan-ly-tests.mjs sao-luu-2343-p0-tests.mjs sao-luu-tests.mjs d07-tests.mjs dr-tests.mjs) do (
  node %%T > "%OUT%\%%~nT.txt" 2>&1
  if errorlevel 1 ( echo %%T : LOI & set RC=1 ) else ( echo %%T : ma 0 )
)
node ..\..\performance\du-bao-2354.mjs --json "%OUT%\du-bao-2354.json" > "%OUT%\du-bao-2354.md" 2>&1
popd
pushd security
call npm run -s check > "%OUT%\rules-check.txt" 2>&1 || set RC=1
popd
where bash >nul 2>&1 && ( bash staging/scripts/qa-emulator/tu-kiem-bo-chay-2354.sh > "%OUT%\tu-kiem-bo-chay-2354.txt" 2>&1 || set RC=1 )
echo KET QUA: %RC% (0 = moi bo ma 0) - %OUT%
exit /b %RC%
