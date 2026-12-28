@echo off
chcp 65001 >nul
setlocal EnableExtensions
set "H=%~dp0..\"
call "%~dp0cau-hinh.bat" || exit /b 1
echo === KIEM TRA MOI TRUONG SAO LUU ARCOTEK ===
set LOI=0
where node >nul 2>nul || (echo [LOI] Chua cai Node.js 18+ & set LOI=1)
for /f "tokens=1 delims=v." %%v in ('node -v 2^>nul') do set NV=%%v
node -e "process.exit(+process.versions.node.split('.')[0]>=18?0:1)" || (echo [LOI] Node.js phai tu 18 tro len & set LOI=1)
if not exist "%H%node_modules\firebase-admin" (echo [LOI] Chua cai thu vien: mo thu muc %H% va chay "npm ci" & set LOI=1)
if not exist "%THU_MUC%" (echo [LOI] Khong tao duoc thu muc %THU_MUC% & set LOI=1)
if defined FIRESTORE_EMULATOR_HOST (echo [CHU Y] Dang tro toi Emulator %FIRESTORE_EMULATOR_HOST%) else (
  if not defined GOOGLE_APPLICATION_CREDENTIALS (echo [LOI] Chua dat GOOGLE_APPLICATION_CREDENTIALS trong cau-hinh.bat & set LOI=1) else if not exist "%GOOGLE_APPLICATION_CREDENTIALS%" (echo [LOI] Khong thay tep khoa tai khoan dich vu & set LOI=1)
  echo "%GOOGLE_APPLICATION_CREDENTIALS%" | findstr /i /c:"%H%" >nul && (echo [LOI] Tep khoa tai khoan dich vu NAM TRONG thu muc ma nguon - chuyen ra ngoai & set LOI=1))
if exist "%TEP_KHOA%" (call "%~dp0_nap-khoa.bat" && echo [DAT] Giai ma duoc tep khoa ma hoa ^(khong hien thi^)) else (echo [CANH BAO] Chua co tep khoa ma hoa - ban sao luu se KHONG ma hoa. Chay tao-khoa.bat.)
powershell -NoProfile -Command "$d = Get-PSDrive ((Resolve-Path '%THU_MUC%').Drive.Name); $f=[math]::Round($d.Free/1GB,1); Write-Host ('O dia con trong: ' + $f + ' GiB'); if ($f -lt 5) { exit 1 }" || (echo [LOI] O dia con duoi 5 GiB & set LOI=1)
schtasks /query /tn "ARCOTEK Sao luu gia tang" >nul 2>nul && echo [DAT] Da co tac vu dinh ky "ARCOTEK Sao luu gia tang" || echo [CHU Y] Chua lap tac vu dinh ky - xem WINDOWS-BACKUP-GUIDE.md muc 4 ^(anh / chi tu lap, cong cu khong tu tao^)
if %LOI%==0 (echo KET LUAN: MOI TRUONG DAT.) else (echo KET LUAN: CON LOI - sua cac muc [LOI] truoc khi sao luu.)
exit /b %LOI%
