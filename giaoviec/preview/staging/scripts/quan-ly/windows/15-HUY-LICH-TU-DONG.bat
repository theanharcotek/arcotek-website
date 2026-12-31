@echo off
chcp 65001 >nul
setlocal EnableExtensions
title ARCOTEK - 15 HUY LICH TU DONG
echo Go bo 5 tac vu ARCOTEK khoi Task Scheduler (KHONG xoa ban sao luu nao).
set /p XN=Go DONG Y de go bo: 
if /i not "%XN%"=="DONG Y" (echo Da huy. & pause & exit /b 1)
for %%T in ("ARCOTEK-1-Sao-luu-hang-ngay" "ARCOTEK-2-Sao-luu-toan-bo-thu-Bay" "ARCOTEK-3-Kiem-ke-Chu-nhat" "ARCOTEK-4-Dien-tap-cuoi-thang" "ARCOTEK-5-Chay-bu-khi-bat-may") do (schtasks /delete /f /tn %%T >nul 2>nul && echo Da go: %%~T || echo Khong co: %%~T)
pause
