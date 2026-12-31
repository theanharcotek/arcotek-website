@echo off
chcp 65001 >nul
setlocal EnableExtensions
set "H=%~dp0..\"
call "%~dp0cau-hinh.bat" || exit /b 1
call "%~dp0_nap-khoa.bat" || exit /b 1
if not exist "%THU_MUC%\nhat-ky" mkdir "%THU_MUC%\nhat-ky"
set "LOG=%THU_MUC%\nhat-ky\%~n0-%DATE:~-4%%DATE:~3,2%%DATE:~0,2%.log"
rem Tiep tuc chu ky toan bo dang do (sau khi het ngan sach / mat dien / mat mang). Khong co chu ky do dang thi lap chu ky moi.
node "%H%sao-luu.mjs" --project %PROJECT% --thu-muc "%THU_MUC%" --trang-thai
echo [%DATE% %TIME%] TIEP TUC CHU KY %PROJECT% >> "%LOG%"
rem Chu ky toan bo CHIA NHIEU LAN theo ngan sach: moi lan doc toi da NGAN_SACH_LAN luot, chay lai de tiep tuc (ma 7 = tam dung, binh thuong).
rem Neu chung nhan quet cau truc het han / chua co: quet truoc (cung co ngan sach, tiep tuc duoc).
node -e "const f=process.argv[1];const fs=require('fs');try{const c=JSON.parse(fs.readFileSync(f,'utf8'));process.exit(Date.now()-c.ketThuc<30*864e5?0:1)}catch{process.exit(1)}" "%THU_MUC%\quet-cau-truc\chung-nhan-cau-truc.json" || (
  echo [%DATE% %TIME%] QUET CAU TRUC >> "%LOG%"
  node "%H%sao-luu.mjs" --project %PROJECT% --kieu quet-cau-truc --thu-muc "%THU_MUC%" --ngan-sach %NGAN_SACH_LAN% --ngan-sach-ngay %NGAN_SACH_NGAY% >> "%LOG%" 2>&1 )
node "%H%sao-luu.mjs" --project %PROJECT% --kieu full --thu-muc "%THU_MUC%" --ngan-sach %NGAN_SACH_LAN% --ngan-sach-ngay %NGAN_SACH_NGAY% >> "%LOG%" 2>&1
set RC=%ERRORLEVEL%
echo [%DATE% %TIME%] ma %RC% >> "%LOG%"
rem Sửa lỗi QA 2.3.4.2: chu kỳ xong là UNVERIFIED cho tới khi có lần QUÉT CẤU TRÚC bắt đầu SAU mốc → quét xác minh ngay (có ngân sách, chạy tiếp được)
if %RC%==0 node "%H%sao-luu.mjs" --project %PROJECT% --kieu quet-cau-truc --thu-muc "%THU_MUC%" --ngan-sach %NGAN_SACH_LAN% --ngan-sach-ngay %NGAN_SACH_NGAY% >> "%LOG%" 2>&1
node "%H%bao-cao-sao-luu.mjs" --project %PROJECT% --thu-muc "%THU_MUC%"
if %RC%==7 (echo Chu ky TAM DUNG theo ngan sach - CHUA HOAN TAT. Lan chay sau ^(tiep-tuc-sao-luu.bat hoac tac vu dinh ky^) se tiep tuc. & exit /b 0)
if %RC%==11 (echo NGAN SACH MOI LAN QUA NHO - tang NGAN_SACH_LAN trong cau-hinh.bat & if not defined KHONG_DUNG pause)
if %RC%==6 (echo CHU KY CHUA DAY DU ^(INCOMPLETE^) - co du lieu moi ngoai pham vi: chay lai sao-luu-toan-bo.bat de lap chu ky moi. & if not defined KHONG_DUNG pause)
if not %RC%==0 if not %RC%==7 (echo SAO LUU TOAN BO LOI (ma %RC%) - xem %LOG% & if not defined KHONG_DUNG pause)
exit /b %RC%
