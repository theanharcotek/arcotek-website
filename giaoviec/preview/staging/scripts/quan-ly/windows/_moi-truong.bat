@echo off
rem Nap cau hinh + khoa cho tien trinh nay (KHONG ghi khoa ra dia, KHONG in ra man hinh).
rem ARCOTEK_CAU_HINH: tep JSON cau hinh (NGOAI thu muc kho, khong chua khoa). Mac dinh %LOCALAPPDATA%\ARCOTEK\quan-ly.json
if not defined ARCOTEK_CAU_HINH set "ARCOTEK_CAU_HINH=%LOCALAPPDATA%\ARCOTEK\quan-ly.json"
if not defined TEP_KHOA set "TEP_KHOA=%LOCALAPPDATA%\ARCOTEK\sao-luu-khoa.dpapi"
where node >nul 2>nul || (echo [LOI] Chua cai Node.js - tai ban LTS tai nodejs.org & exit /b 1)
if defined SAO_LUU_KHOA exit /b 0
if not exist "%TEP_KHOA%" (echo [CANH BAO] Chua co tep khoa "%TEP_KHOA%" - chay 02-CAI-DAT-BACKUP-MANAGER.bat & exit /b 0)
for /f "usebackq delims=" %%K in (`powershell -NoProfile -Command "$s = Get-Content -Raw -LiteralPath $env:TEP_KHOA | ConvertTo-SecureString; [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))"`) do set "SAO_LUU_KHOA=%%K"
if not defined SAO_LUU_KHOA (echo [LOI] Khong giai ma duoc tep khoa - sai tai khoan Windows? & exit /b 1)
exit /b 0
