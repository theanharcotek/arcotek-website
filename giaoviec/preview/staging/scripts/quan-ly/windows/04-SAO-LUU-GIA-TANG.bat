@echo off
chcp 65001 >nul
setlocal EnableExtensions
rem 04 SAO LUU GIA TANG - goi bo dieu phoi (khoa 1 tien trinh, kiem tra truoc, gioi han thoi gian, ghi lich su)
call "%~dp0_chay-viec.bat" hang-ngay
exit /b %ERRORLEVEL%
