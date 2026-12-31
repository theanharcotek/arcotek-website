@echo off
chcp 65001 >nul
setlocal EnableExtensions
set "W=%~dp0"
set "H=%~dp0..\..\"
call "%W%_moi-truong.bat" || (pause & exit /b 1)

rem Goi bo dieu phoi: _chay-viec.bat <viec>   (Task Scheduler dung tep nay)
title ARCOTEK - %~1
node "%H%quan-ly\dieu-phoi.mjs" %1 --cau-hinh "%ARCOTEK_CAU_HINH%"
set RC=%ERRORLEVEL%
if not defined KHONG_DUNG (echo. & if "%RC%"=="0" (echo KET LUAN: DAT) else (echo KET LUAN: CAN XEM LAI - ma %RC%. Mo 12-XEM-BAO-CAO.bat de xem chi tiet.) & pause)
exit /b %RC%
