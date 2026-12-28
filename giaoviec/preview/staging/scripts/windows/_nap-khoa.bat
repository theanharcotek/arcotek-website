@echo off
rem Nap khoa ma hoa tu tep DPAPI vao bien SAO_LUU_KHOA CHI cho tien trinh nay (khong ghi ra dia, khong in ra man hinh).
if defined SAO_LUU_KHOA exit /b 0
if not exist "%TEP_KHOA%" (echo [LOI] Chua co tep khoa %TEP_KHOA% - chay tao-khoa.bat truoc. & exit /b 1)
for /f "usebackq delims=" %%K in (`powershell -NoProfile -Command "$s = Get-Content -Raw '%TEP_KHOA%' | ConvertTo-SecureString; [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))"`) do set "SAO_LUU_KHOA=%%K"
if not defined SAO_LUU_KHOA (echo [LOI] Khong giai ma duoc tep khoa (sai tai khoan Windows?). & exit /b 1)
exit /b 0
