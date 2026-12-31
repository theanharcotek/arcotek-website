@echo off
chcp 65001 >nul
setlocal EnableExtensions
rem 09 KHOI PHUC THU (NGOAI TUYEN) - goi bo dieu phoi (khoa 1 tien trinh, kiem tra truoc, gioi han thoi gian, ghi lich su)
call "%~dp0_chay-viec.bat" khoi-phuc-thu
exit /b %ERRORLEVEL%
