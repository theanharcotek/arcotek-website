@echo off
chcp 65001 >nul
setlocal EnableExtensions
set "H=%~dp0..\"
call "%~dp0cau-hinh.bat" || exit /b 1
call "%~dp0_nap-khoa.bat" || exit /b 1
rem DON DEP - MAC DINH CHAY THU (chi lap ke hoach, KHONG xoa). Xoa that: don-dep-thu.bat /xoa ^<ma 12 ky tu^> (nguoi co ten trong cau-hinh-don-dep.json).
rem Ban ghim: tao tep GIU (noi dung = ly do) trong thu muc ban, vd truoc-migration / truoc-nang-cap. Ban ghim + TOAN BO phu thuoc duoc giu.
if /i "%~1"=="/xoa" (
  if "%~2"=="" (echo Thieu ma xac nhan & exit /b 1)
  if not defined SAO_LUU_NGUOI set /p SAO_LUU_NGUOI=Ten nguoi thuc hien ^(co trong cau-hinh-don-dep.json^): 
  node "%H%don-dep-sao-luu.mjs" --project %PROJECT% --thu-muc "%THU_MUC%" --xac-nhan-xoa %2
) else (
  node "%H%don-dep-sao-luu.mjs" --project %PROJECT% --thu-muc "%THU_MUC%"
)
set RC=%ERRORLEVEL%
if not %RC%==0 (echo Dung - ma %RC% ^(9 = ke hoach bi chan / co ban loi, 3 = kho thay doi sau khi chay thu, 8 = khoi phuc thu that bai, 10 = dang co tien trinh khac^) & if not defined KHONG_DUNG pause)
exit /b %RC%
