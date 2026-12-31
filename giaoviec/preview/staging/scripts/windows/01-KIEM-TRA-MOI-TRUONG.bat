@echo off
rem Kiem tra Node.js, thu vien, khoa, o dia, tac vu dinh ky (khong doc Firestore)
call "%~dp0kiem-tra-moi-truong.bat"
set RC=%ERRORLEVEL%
if not "%RC%"=="0" pause
if not defined KHONG_DUNG if "%RC%"=="0" pause
exit /b %RC%
