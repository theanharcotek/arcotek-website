@echo off
chcp 65001 >nul
setlocal EnableExtensions
set "W=%~dp0"
set "H=%~dp0..\..\"
title ARCOTEK - 02 CAI DAT BACKUP MANAGER
echo ====== CAI DAT ARCOTEK BACKUP ^& RECOVERY MANAGER ======
echo Buoc nay: (1) cai thu vien, (2) tao tep cau hinh, (3) tao khoa ma hoa bao ve bang DPAPI, (4) khoa quyen thu muc kho.
echo KHONG cai lich tu dong (dung 11 rieng). KHONG ket noi he thong that.
where node >nul 2>nul || (echo [LOI] Chua cai Node.js LTS - tai tai nodejs.org roi chay lai. & pause & exit /b 1)
pushd "%H%" && call npm ci --omit=dev --no-audit --no-fund & popd
if not exist "%LOCALAPPDATA%\ARCOTEK" mkdir "%LOCALAPPDATA%\ARCOTEK"
if not defined ARCOTEK_CAU_HINH set "ARCOTEK_CAU_HINH=%LOCALAPPDATA%\ARCOTEK\quan-ly.json"
if exist "%ARCOTEK_CAU_HINH%" (echo Da co cau hinh: "%ARCOTEK_CAU_HINH%" - giu nguyen.) else (
  set /p KHO=Thu muc kho sao luu [vd D:\ARCOTEK SAO LUU]: 
  set /p DP=Thu muc DU PHONG doc lap [o cung ngoai / thu muc SharePoint dong bo, vd E:\ARCOTEK DU PHONG]: 
  set /p PRJ=Ma project Firebase [Staging: arcotek-giaoviec-staging]: 
  call node "%H%quan-ly\cai-dat.mjs" --ra "%ARCOTEK_CAU_HINH%" --kho "%%KHO%%" --du-phong "%%DP%%" --project "%%PRJ%%"
)
if not defined TEP_KHOA set "TEP_KHOA=%LOCALAPPDATA%\ARCOTEK\sao-luu-khoa.dpapi"
if exist "%TEP_KHOA%" (echo Da co tep khoa - giu nguyen.) else (
  echo.
  echo TAO KHOA MA HOA: go cum mat khau ^>= 16 ky tu. GHI RA GIAY, cat vao ket / giao chu doanh nghiep giu - mat khoa = KHONG giai ma duoc ban sao.
  powershell -NoProfile -Command "$a = Read-Host 'Cum mat khau' -AsSecureString; $b = Read-Host 'Nhap lai' -AsSecureString; $p1=[Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($a)); $p2=[Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($b)); if ($p1 -ne $p2 -or $p1.Length -lt 16) { Write-Host '[LOI] Khong khop hoac ngan hon 16 ky tu'; exit 1 }; $a | ConvertFrom-SecureString | Set-Content -LiteralPath $env:TEP_KHOA" || (pause & exit /b 1)
)
for /f "usebackq delims=" %%K in (`node -e "console.log(require(process.env.ARCOTEK_CAU_HINH).kho)"`) do set "KHO_CF=%%K"
echo.
set /p XN=Khoa quyen thu muc kho "%KHO_CF%" chi cho tai khoan %USERNAME% va Administrators? Go DONG Y: 
if /i "%XN%"=="DONG Y" (icacls "%KHO_CF%" /inheritance:r /grant:r "%USERNAME%:(OI)(CI)F" /grant:r "*S-1-5-32-544:(OI)(CI)F" >nul && echo Da khoa quyen.) else echo Bo qua khoa quyen.
echo.
echo XONG. Tiep theo: 01-KIEM-TRA-MOI-TRUONG.bat, roi 03-SAO-LUU-TOAN-BO.bat, roi 11-CAI-LICH-TU-DONG.bat.
pause
