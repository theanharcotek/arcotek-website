@echo off
chcp 65001 >nul
setlocal EnableExtensions
call "%~dp0cau-hinh.bat" || (pause & exit /b 1)
title ARCOTEK - 10 CAI DAT LICH TU DONG
echo ====== CAI DAT LICH SAO LUU TU DONG (Windows Task Scheduler, tai khoan Windows hien tai) ======
echo  - Hang ngay 18:40 : 03-SAO-LUU-GIA-TANG
echo  - Thu Bay 19:10   : 02-SAO-LUU-TOAN-BO (chia nho theo ngan sach)
echo  - Hang ngay 20:10 : 05-TIEP-TUC-SAO-LUU (tiep tuc chu ky dang do + kiem ke sau moc)
echo  - Ngay 1 hang thang 09:10 : 06-KHOI-PHUC-THU (ngoai tuyen, khong ghi Firestore)
echo  - Hang ngay 07:50 : 12-KIEM-TRA-KHA-NANG-PHUC-HOI (canh bao neu may khong chay dung lich)
echo Cong cu KHONG tu chay khi chua xac nhan. Co the go bo bang: schtasks /delete /tn "ARCOTEK ..." /f
set /p XN=Go DONG Y de tao cac tac vu tren: 
if /i not "%XN%"=="DONG Y" (echo Da huy - khong tao tac vu nao. & pause & exit /b 1)
set "W=%~dp0"
schtasks /create /f /tn "ARCOTEK Sao luu gia tang" /sc daily /st 18:40 /tr "cmd /c set KHONG_DUNG=1 && \"%W%03-SAO-LUU-GIA-TANG.bat\"" || goto :loi
schtasks /create /f /tn "ARCOTEK Sao luu toan bo" /sc weekly /d SAT /st 19:10 /tr "cmd /c set KHONG_DUNG=1 && \"%W%02-SAO-LUU-TOAN-BO.bat\"" || goto :loi
schtasks /create /f /tn "ARCOTEK Tiep tuc sao luu" /sc daily /st 20:10 /tr "cmd /c set KHONG_DUNG=1 && \"%W%05-TIEP-TUC-SAO-LUU.bat\"" || goto :loi
schtasks /create /f /tn "ARCOTEK Khoi phuc thu" /sc monthly /d 1 /st 09:10 /tr "cmd /c set KHONG_DUNG=1 && \"%W%06-KHOI-PHUC-THU.bat\"" || goto :loi
schtasks /create /f /tn "ARCOTEK Kiem tra phuc hoi" /sc daily /st 07:50 /tr "cmd /c set KHONG_DUNG=1 && \"%W%12-KIEM-TRA-KHA-NANG-PHUC-HOI.bat\"" || goto :loi
echo DA TAO 5 TAC VU. Luu y: may tinh phai BAT vao gio chay (hoac bat "Run task as soon as possible after a scheduled start is missed" trong Task Scheduler).
pause & exit /b 0
:loi
echo [LOI] Khong tao duoc tac vu (thieu quyen?). Khong co tac vu nao bi sua them. & pause & exit /b 1
