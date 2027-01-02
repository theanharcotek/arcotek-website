@echo off
chcp 65001 >nul
rem BO CHAY KIEM THU EMULATOR GD 2.3.5.4 (Windows) - E1 E2 E3(x2) E4 E5 KB200 MIX LEGACY BANG-CHUNG DIEN-TAP CHINH-THUC LAP. Chay trong staging\scripts. Can Java 21+, Node 22, npm ci.
rem   qa-emulator\chay-e-2354.bat [E1 E2 E3 E4 E5 KB200 MIX LEGACY BANG-CHUNG DIEN-TAP CHINH-THUC LAP]   (khong tham so = tat ca)
rem Ket qua cuoi cung do qa-emulator\kiem-ket-qua.mjs quyet dinh (khong tin ma thoat don thuan). Khong dang nhap Firebase that: project demo-*, 127.0.0.1.
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0.."
set "SC=%CD%"
for %%I in ("%SC%\..\..\security") do set "SEC=%%~fI"
if "%FB%"=="" set "FB=npx --no-install firebase"
for /f %%T in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd-HHmmss"') do set "TS=%%T"
set "RUN=%SC%\lan-chay-2354\%TS%-%RANDOM%"
if exist "%RUN%" ( echo Thu muc lan chay da ton tai - khong ghi de & exit /b 21 )
mkdir "%RUN%\cau-hinh" "%RUN%\E1\tai-chinh-log"
copy /y "%SEC%\firestore.rules" "%RUN%\cau-hinh\firestore.rules" >nul
set S1=& set S2=
for /f "skip=1 tokens=1" %%H in ('certutil -hashfile "%SEC%\firestore.rules" SHA256 ^| findstr /v ":"') do if not defined S1 set "S1=%%H"
for /f "skip=1 tokens=1" %%H in ('certutil -hashfile "%RUN%\cau-hinh\firestore.rules" SHA256 ^| findstr /v ":"') do if not defined S2 set "S2=%%H"
> "%RUN%\rules-sha256.txt" echo nguon %S1% %SEC%\firestore.rules
>> "%RUN%\rules-sha256.txt" echo ban-sao %S2% %RUN%\cau-hinh\firestore.rules
if /i not "%S1%"=="%S2%" ( echo SHA-256 Rules LECH - dung & exit /b 20 )
> "%RUN%\cau-hinh\firebase.json" echo { "firestore": { "rules": "firestore.rules" }, "emulators": { "firestore": { "host": "127.0.0.1", "port": 8197 }, "auth": { "host": "127.0.0.1", "port": 9197 }, "ui": { "enabled": false }, "singleProjectMode": false } }
set "CFG=%RUN%\cau-hinh\firebase.json"
set "CM="
for /f %%C in ('git rev-parse HEAD 2^>nul') do set "CM=%%C"
if not defined CM if exist "%SC%\..\..\..\..\COMMIT.txt" for /f "tokens=2" %%C in ('findstr /r "Commit:" "%SC%\..\..\..\..\COMMIT.txt"') do set "CM=%%C"
for /f "delims=" %%J in ('java -version 2^>^&1 ^| findstr /i version') do set "JV=%%J"
node -e "require('fs').writeFileSync(process.argv[1], JSON.stringify({commit: process.argv[2]||'khong-ro', node: process.version, java: process.argv[3]||'khong co', heDieuHanh: process.platform, batDau: new Date().toISOString()}, null, 1))" "%RUN%\moi-truong.json" "%CM%" "%JV%"
> "%RUN%\ma-thoat.tsv" echo pha	ma_thoat	bat_dau	ket_thuc
set "PHA=%*"
if "%PHA%"=="" set "PHA=E1 E2 E3 E4 E5 KB200 MIX LEGACY BANG-CHUNG DIEN-TAP CHINH-THUC LAP"
for %%P in (%PHA%) do call :pha %%P
set "DS=%PHA: =,%"
node qa-emulator\kiem-ket-qua.mjs "%RUN%" --pha %DS%
set TONG=%ERRORLEVEL%
echo KET QUA: %TONG% (0 = DAT) - %RUN%
exit /b %TONG%

:pha
if /i "%1"=="E1" ( for %%F in (rules.test.mjs rules.q1r.test.mjs rules.maint.test.mjs rules.concurrency.test.mjs rules.chotso.test.mjs rules.xoa.test.mjs rules.ketnoi.test.mjs rules.danhmuc.test.mjs rules.theodoi.test.mjs rules.trangthai.test.mjs rules.n100.test.mjs) do call :e1 %%F
  call :e1tc 1 & call :e1tc 2 & call :e1tc 3 & call :e1tc 4
  goto :eof )
if /i "%1"=="E2" ( call :chay E2 emulators:exec --config "%CFG%" --only firestore --project demo-2343 "node qa-emulator/p0-p1-emulator.mjs --thu-muc \"%RUN%\E2-qa-out\"" & goto :eof )
if /i "%1"=="E3" ( call :e3 E3-lan1 & call :e3 E3-lan2 & goto :eof )
if /i "%1"=="E4" ( call :chay E4 emulators:exec --config "%CFG%" --project demo-auth-dich --only firestore,auth "node qa-emulator/auth-emulator.mjs" & goto :eof )
if /i "%1"=="E5" ( call :e5 & goto :eof )
if /i "%1"=="KB200" ( call :chay KB200 emulators:exec --config "%CFG%" --only firestore --project demo-arcotek-saoluu "node kich-ban-200.mjs" & goto :eof )
if /i "%1"=="MIX" ( call :chay MIX emulators:exec --config "%CFG%" --only firestore --project demo-mix "node tai-chinh/mix-tests.mjs --emulator --json \"%RUN%\MIX.json\"" & goto :eof )
if /i "%1"=="LEGACY" ( mkdir "%RUN%\LEGACY" & call :chay LEGACY emulators:exec --config "%CFG%" --only firestore,auth --project demo-legacy-dich "node qa-emulator/legacy-emulator.mjs --thu-muc \"%RUN%\LEGACY\"" & goto :eof )
if /i "%1"=="BANG-CHUNG" ( call :chay BANG-CHUNG emulators:exec --config "%CFG%" --only firestore --project demo-bang-chung "node tai-chinh/bang-chung-emulator.mjs --json \"%RUN%\BANG-CHUNG.json\"" & goto :eof )
if /i "%1"=="DIEN-TAP" ( call :chay DIEN-TAP emulators:exec --config "%CFG%" --only firestore --project demo-dt1-nguon "node full-dr/dien-tap-hai-lan-mo-phong.mjs --emulator --json \"%RUN%\DIEN-TAP.json\"" & goto :eof )
if /i "%1"=="CHINH-THUC" ( call :chay CHINH-THUC emulators:exec --config "%CFG%" --only firestore --project demo-arcotek-chinh "cd /d \"%SEC%\" && node tools/run-suites.mjs" & goto :eof )
if /i "%1"=="LAP" ( call :chay LAP emulators:exec --config "%CFG%" --only firestore --project demo-arcotek-lap "cd /d \"%SEC%\" && node tools/repeat-concurrency.mjs 10" & goto :eof )
echo Pha khong hop le: %1 & call :ghi %1 2
goto :eof

:e1
set "RF=firestore.rules"
echo %1 | findstr /b "rules.q1r" >nul && set "RF=firestore.rules.q1r"
echo %1 | findstr /b "rules.maint" >nul && set "RF=firestore.rules.maint"
echo %1 | findstr /b "rules.chotso" >nul && set "RF=firestore.rules.chotso"
set "D=%RUN%\E1\cfg-%1"
mkdir "%D%" & copy /y "%SEC%\%RF%" "%D%\%RF%" >nul
powershell -NoProfile -Command "(Get-Content '%CFG%') -replace '\"rules\": \"firestore.rules\"','\"rules\": \"%RF%\"' | Set-Content '%D%\firebase.json'"
call :chay E1-%1 emulators:exec --config "%D%\firebase.json" --only firestore --project demo-e1 "cmd /c \"cd /d %SEC% && set TCH_LOG_DIR=%RUN%\E1\tai-chinh-log && node --test --test-concurrency=1 --test-reporter=tap %1 > %RUN%\E1\%1.tap\""
goto :eof

:e1tc
rem GD 2.3.5.4: tai chinh 4 nhom, moi nhom mot phien Emulator + thu muc cau hinh rieng
set "D=%RUN%\E1\cfg-rules.taichinh.test.mjs-nhom%1"
mkdir "%D%" & copy /y "%SEC%\firestore.rules" "%D%\firestore.rules" >nul
copy /y "%CFG%" "%D%\firebase.json" >nul
call :chay E1-rules.taichinh.test.mjs-nhom%1 emulators:exec --config "%D%\firebase.json" --only firestore --project demo-e1-taichinh-n%1 "cmd /c \"cd /d %SEC% && set TCH_LOG_DIR=%RUN%\E1\tai-chinh-log\nhom%1 && node tools/chay-nhom-taichinh.mjs %1 %RUN%\E1\rules.taichinh.test.mjs.nhom%1.tap\""
goto :eof

:e3
mkdir "%RUN%\%1"
call :chay %1-nguon emulators:exec --config "%CFG%" --project demo-arcotek-nguon --only firestore,auth "node full-dr/full-dr-emulator.mjs --pha nguon --thu-muc \"%RUN%\%1\""
if not "!RC!"=="0" ( echo %1: PHA NGUON LOI - KHONG chay pha dich> "%RUN%\%1\DUNG-PHA-DICH.txt" & call :ghi %1-dich 99 & goto :eof )
call :chay %1-dich emulators:exec --config "%CFG%" --project demo-arcotek-dich --only firestore,auth "node full-dr/full-dr-emulator.mjs --pha dich --thu-muc \"%RUN%\%1\""
goto :eof

:e5
rem Hai lan seed trong CUNG mot phien Emulator, kiem RIENG: lan 1 bat buoc 0 (khac 0 -> FAIL ngay, khong chay lan 2); lan 2 bat buoc 3.
call %FB% emulators:exec --config "%CFG%" --project demo-arcotek-staging --only firestore,auth "node qa-emulator/e5-hai-lan.mjs \"%RUN%\"" > "%RUN%\E5.log" 2>&1
set R1=98
for /f %%R in ('type "%RUN%\E5-seed1.rc" 2^>nul') do set R1=%%R
call :ghi E5-seed1 !R1!
if not "!R1!"=="0" ( echo E5: seed lan dau ma !R1! - FAIL, khong chay lan 2> "%RUN%\E5-DUNG.txt" & goto :eof )
set R2=98
for /f %%R in ('type "%RUN%\E5-seed2.rc" 2^>nul') do set R2=%%R
call :ghi E5-seed2 !R2!
goto :eof

:chay
set "TEN=%1"
shift
set "ARGS="
:gom
if "%~1"=="" goto :goi
set ARGS=!ARGS! %1
shift
goto :gom
:goi
call %FB% !ARGS! > "%RUN%\%TEN%.log" 2>&1
set RC=!ERRORLEVEL!
call :ghi %TEN% !RC!
goto :eof

:ghi
>> "%RUN%\ma-thoat.tsv" echo %1	%2	%DATE% %TIME%	%DATE% %TIME%
echo == %1: ma %2
goto :eof
