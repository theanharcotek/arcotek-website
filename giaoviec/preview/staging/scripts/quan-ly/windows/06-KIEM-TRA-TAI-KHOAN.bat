@echo off
chcp 65001 >nul
setlocal EnableExtensions
rem 06 KIEM TRA TAI KHOAN - goi bo dieu phoi (khoa 1 tien trinh, kiem tra truoc, gioi han thoi gian, ghi lich su)
call "%~dp0_chay-viec.bat" tai-khoan
exit /b %ERRORLEVEL%
