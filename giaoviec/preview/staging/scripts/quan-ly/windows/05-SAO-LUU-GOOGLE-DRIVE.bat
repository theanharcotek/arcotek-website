@echo off
chcp 65001 >nul
setlocal EnableExtensions
rem 05 SAO LUU GOOGLE DRIVE - goi bo dieu phoi (khoa 1 tien trinh, kiem tra truoc, gioi han thoi gian, ghi lich su)
call "%~dp0_chay-viec.bat" drive
exit /b %ERRORLEVEL%
