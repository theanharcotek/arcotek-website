@echo off
chcp 65001 >nul
setlocal EnableExtensions
set "H=%~dp0..\"
call "%~dp0cau-hinh.bat" || exit /b 1
rem Tao tep khoa ma hoa ban sao luu, bao ve bang DPAPI (chi tai khoan Windows hien tai tren may nay giai ma duoc).
rem QUAN TRONG: ghi cum mat khau ra GIAY / trinh quan ly mat khau va cat o noi an toan KHAC may nay - may hong thi chi co cum do moi mo duoc ban sao luu.
if not exist "%LOCALAPPDATA%\ARCOTEK" mkdir "%LOCALAPPDATA%\ARCOTEK"
if exist "%TEP_KHOA%" (echo Da co %TEP_KHOA% - xoa tay neu that su muon doi khoa ^(ban cu se KHONG mo duoc bang khoa moi^). & exit /b 1)
powershell -NoProfile -Command "$a = Read-Host 'Nhap cum mat khau (>= 16 ky tu)' -AsSecureString; $b = Read-Host 'Nhap lai' -AsSecureString; $p1=[Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($a)); $p2=[Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($b)); if ($p1 -ne $p2 -or $p1.Length -lt 16) { Write-Host 'Khong khop hoac qua ngan'; exit 1 }; $a | ConvertFrom-SecureString | Set-Content -Path '%TEP_KHOA%'; Write-Host 'Da tao tep khoa (DPAPI).'"
exit /b %ERRORLEVEL%
