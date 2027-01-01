@echo off
chcp 65001 >nul
rem DIEN TAP MAT TOAN BO HE THONG (E3) - GD 2.3.5.1: goi bo chay chung qa-emulator\chay-e-2351.bat E3
call "%~dp0..\qa-emulator\chay-e-2351.bat" E3
exit /b %ERRORLEVEL%
