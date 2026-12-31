@echo off
chcp 65001 >nul
setlocal EnableExtensions
set "W=%~dp0"
set "H=%~dp0..\..\"
call "%W%_moi-truong.bat" || (pause & exit /b 1)

title ARCOTEK - 11 CAI LICH TU DONG
echo ====== CAI LICH TU DONG (Windows Task Scheduler, tai khoan %USERNAME%) ======
echo  1 Thu Hai-Thu Sau 18:30 : gia tang Firestore - Drive thay doi - tai khoan - xac minh theo nhom - du phong
echo  2 Thu Bay 18:30         : gia tang + sao luu TOAN BO (chia nho theo ngan sach)
echo  3 Chu nhat 18:30        : kiem ke cay day du + kiem ke Drive + don dep CHAY THU (khong xoa)
echo  4 Ngay cuoi thang 21:00 : khoi phuc thu ngoai tuyen + kiem tra Drive + du phong
echo  5 Khi dang nhap / khoi dong may va 07:50 : chay bu lich bi bo lo (mat dien, may tat, cap nhat Windows)
echo Moi tac vu: chay ngay khi may mo lai neu lo gio, danh thuc may khi ngu, KHONG chay chong.
set /p XN=Go DONG Y de tao 5 tac vu: 
if /i not "%XN%"=="DONG Y" (echo Da huy - khong tao tac vu nao. & pause & exit /b 1)
set "LX=%TEMP%\arcotek-lich-xml"
node "%H%quan-ly\tao-lich.mjs" --ra "%LX%" --bat "%W:~0,-1%" --nguoi-dung "%USERDOMAIN%\%USERNAME%" || (pause & exit /b 1)
for %%F in ("%LX%\*.xml") do (schtasks /create /f /tn "%%~nF" /xml "%%F" >nul && echo Da tao: %%~nF || (echo [LOI] Khong tao duoc %%~nF & set LOI=1))
if defined LOI (echo Co loi - kiem tra quyen. & pause & exit /b 1)
echo DA TAO 5 TAC VU. Go bo bang 15-HUY-LICH-TU-DONG.bat.
pause
