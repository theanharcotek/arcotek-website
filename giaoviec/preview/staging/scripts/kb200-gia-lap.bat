@echo off
rem Kich ban dau-cuoi 35 buoc tren firebase-admin GIA LAP (khong can Emulator). Ket qua = PASS MO PHONG.
setlocal
set H=%~dp0
set T=%TEMP%\kb200-%RANDOM%
mkdir "%T%"
pushd "%T%"
set SAO_LUU_KHOA=khoa-thu-gia-lap
set GIA_LAP_TEP=%T%\gl.json
set FIRESTORE_EMULATOR_HOST=127.0.0.1:9
set KB_NODE_ARGS=--import file:///%H:\=/%gia-lap/dang-ky.mjs
node --import "file:///%H:\=/%gia-lap/dang-ky.mjs" "%H%kich-ban-200.mjs"
set RC=%ERRORLEVEL%
popd
echo Thu muc chay: %T% - ma %RC%
exit /b %RC%
