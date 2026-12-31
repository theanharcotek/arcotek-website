@echo off
chcp 65001 >nul
setlocal EnableExtensions
set "W=%~dp0"
set "H=%~dp0..\..\"
call "%W%_moi-truong.bat" || (pause & exit /b 1)

title ARCOTEK - 01 KIEM TRA MOI TRUONG
node "%H%quan-ly\moi-truong.mjs" --cau-hinh "%ARCOTEK_CAU_HINH%"
set RC=%ERRORLEVEL%
if not defined KHONG_DUNG pause
exit /b %RC%
