@echo off
chcp 65001 >nul
rem BO CHAY KIEM THU EMULATOR GD 2.3.5.1 (Windows). Chay trong staging\scripts. Can Java 21+, Node 22, npm ci (security + staging\scripts).
rem   qa-emulator\chay-e-2351.bat [E1 E2 E3 E4 E5 KB200]   (khong tham so = tat ca)
rem Rules sao chep vao thu muc cau hinh cua lan chay + kiem SHA-256; thu muc rieng moi lan; E3 nguon loi -> KHONG chay dich; ma thoat that (khong nuot loi).
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0.."
set "SC=%CD%"
for %%I in ("%SC%\..\..\security") do set "SEC=%%~fI"
if "%FB%"=="" set "FB=npx --no-install firebase"
for /f %%T in ('powershell -NoProfile -Command "Get-Date -Format yyyyMMdd-HHmmss"') do set "TS=%%T"
set "RUN=%SC%\lan-chay-2351\%TS%-%RANDOM%"
if exist "%RUN%" ( echo Thu muc lan chay da ton tai - khong ghi de & exit /b 21 )
mkdir "%RUN%\cau-hinh"
copy /y "%SEC%\firestore.rules" "%RUN%\cau-hinh\firestore.rules" >nul
for /f "skip=1 tokens=1" %%H in ('certutil -hashfile "%SEC%\firestore.rules" SHA256 ^| findstr /v ":"') do if not defined S1 set "S1=%%H"
for /f "skip=1 tokens=1" %%H in ('certutil -hashfile "%RUN%\cau-hinh\firestore.rules" SHA256 ^| findstr /v ":"') do if not defined S2 set "S2=%%H"
> "%RUN%\rules-sha256.txt" echo nguon %S1% & >> "%RUN%\rules-sha256.txt" echo ban-sao %S2%
if /i not "%S1%"=="%S2%" ( echo SHA-256 Rules LECH - dung & exit /b 20 )
> "%RUN%\cau-hinh\firebase.json" echo { "firestore": { "rules": "firestore.rules" }, "emulators": { "firestore": { "host": "127.0.0.1", "port": 8197 }, "auth": { "host": "127.0.0.1", "port": 9197 }, "ui": { "enabled": false }, "singleProjectMode": false } }
set "CFG=%RUN%\cau-hinh\firebase.json"
git rev-parse HEAD > "%RUN%\commit.txt" 2>nul
> "%RUN%\ma-thoat.tsv" echo pha	ma_thoat
set TONG=0
set "PHA=%*"
if "%PHA%"=="" set "PHA=E1 E2 E3 E4 E5 KB200"
for %%P in (%PHA%) do call :pha %%P
echo KET QUA: TONG=%TONG% (0 = moi pha ma 0) - thu muc %RUN%
exit /b %TONG%

:pha
if /i "%1"=="E1" ( pushd "%SEC%" & call chay-kiem-thu.bat > "%RUN%\E1.log" 2>&1 & call :ghi E1 !ERRORLEVEL! & popd & goto :eof )
if /i "%1"=="E2" ( call %FB% emulators:exec --config "%CFG%" --only firestore --project demo-2343 "node qa-emulator/p0-p1-emulator.mjs --thu-muc \"%RUN%\E2-qa-out\"" > "%RUN%\E2.log" 2>&1 & call :ghi E2 !ERRORLEVEL! & goto :eof )
if /i "%1"=="E3" ( call :e3 E3-lan1 & call :e3 E3-lan2 & goto :eof )
if /i "%1"=="E4" ( call %FB% emulators:exec --config "%CFG%" --project demo-auth-dich --only firestore,auth "node qa-emulator/auth-emulator.mjs" > "%RUN%\E4.log" 2>&1 & call :ghi E4 !ERRORLEVEL! & goto :eof )
if /i "%1"=="E5" ( call %FB% emulators:exec --config "%CFG%" --project demo-arcotek-staging --only firestore,auth "node staging-235/seed-staging.mjs --project demo-arcotek-staging --kho-lien-ket \"%RUN%\E5-lk\" --ghi --xac-nhan demo-arcotek-staging" > "%RUN%\E5.log" 2>&1 & call :ghi E5 !ERRORLEVEL! & goto :eof )
if /i "%1"=="KB200" ( call %FB% emulators:exec --config "%CFG%" --only firestore --project demo-arcotek-saoluu "node kich-ban-200.mjs" > "%RUN%\KB200.log" 2>&1 & call :ghi KB200 !ERRORLEVEL! & goto :eof )
echo Pha khong hop le: %1 & call :ghi %1 2
goto :eof

:e3
mkdir "%RUN%\%1"
call %FB% emulators:exec --config "%CFG%" --project demo-arcotek-nguon --only firestore,auth "node full-dr/full-dr-emulator.mjs --pha nguon --thu-muc \"%RUN%\%1\"" > "%RUN%\%1-nguon.log" 2>&1
set RC=!ERRORLEVEL!
call :ghi %1-nguon !RC!
if not "!RC!"=="0" ( echo %1: PHA NGUON LOI - KHONG chay pha dich> "%RUN%\%1\DUNG-PHA-DICH.txt" & call :ghi %1-dich 99 & goto :eof )
call %FB% emulators:exec --config "%CFG%" --project demo-arcotek-dich --only firestore,auth "node full-dr/full-dr-emulator.mjs --pha dich --thu-muc \"%RUN%\%1\"" > "%RUN%\%1-dich.log" 2>&1
call :ghi %1-dich !ERRORLEVEL!
goto :eof

:ghi
>> "%RUN%\ma-thoat.tsv" echo %1	%2
echo == %1: ma %2
if not "%2"=="0" set TONG=1
goto :eof
