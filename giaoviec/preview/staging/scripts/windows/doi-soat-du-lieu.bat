@echo off
chcp 65001 >nul
setlocal EnableExtensions
set "H=%~dp0..\"
call "%~dp0cau-hinh.bat" || exit /b 1
rem DOI SOAT NGHIEP VU sau khoi phuc - CHI DOC, KHONG SUA. Can 2 tham so: project DA KHOI PHUC (Staging / Emulator) va NGUON (project hoac tep JSON da chot).
rem   doi-soat-du-lieu.bat arcotek-giaoviec-staging D:\ARCOTEK-SAO-LUU\nguon-tai-moc.json
if "%~2"=="" (echo Cach dung: %~nx0 ^<project-da-khoi-phuc^> ^<project-nguon ^| tep-nguon.json^> & exit /b 1)
if /i "%~1"=="arcotek-giaoviec" (echo TU CHOI: khong doi soat bang cach doc toan bo production tu may nay - khoi phuc vao Staging roi doi soat. & exit /b 2)
node "%H%doi-soat-sau-khoi-phuc.mjs" --dich %1 --nguon %2
set RC=%ERRORLEVEL%
if %RC%==6 echo CO SAI LECH - KHONG tu sua. Nguoi co tham quyen (Ke toan / BGD) xem bao cao doi-soat-*.csv va quyet dinh.
exit /b %RC%
