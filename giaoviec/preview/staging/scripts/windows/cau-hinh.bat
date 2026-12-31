@echo off
rem ===== CAU HINH SAO LUU ARCOTEK (GD 2.3.4.3) - SUA CAC DONG SET BEN DUOI CHO DUNG MAY CUA ANH / CHI =====
rem KHONG ghi mat khau, khoa ma hoa hay khoa rieng Firebase vao tep nay.
rem  - PROJECT        : ma project Firebase (Staging de thu, vd arcotek-giaoviec-staging; KHONG dung production khi chua duyet)
rem  - THU_MUC        : thu muc chua ban sao luu (o dia rieng, khong phai thu muc dong bo OneDrive)
rem  - NGAN_SACH_NGAY : so luot doc Firestore toi da / ngay han muc cho sao luu (mac dinh 20000 / 50000 mien phi)
rem  - NGAN_SACH_LAN  : so luot doc toi da / 1 lan chay chu ky toan bo (chia nho, chay tiep o lan sau)
rem  - GOOGLE_APPLICATION_CREDENTIALS : duong dan tep khoa tai khoan dich vu - DAT NGOAI thu muc ma nguon, chi nguoi quan tri doc duoc
rem  - TEP_KHOA       : tep khoa ma hoa ban sao luu da bao ve bang DPAPI (tao bang tao-khoa.bat), chi giai ma duoc tren dung tai khoan Windows nay
if not defined PROJECT set "PROJECT=arcotek-giaoviec-staging"
if not defined THU_MUC set "THU_MUC=D:\ARCOTEK-SAO-LUU"
if not defined NGAN_SACH_NGAY set "NGAN_SACH_NGAY=20000"
if not defined NGAN_SACH_LAN set "NGAN_SACH_LAN=8000"
rem  - DU_PHONG : luot doc GIU LAI moi ngay cho nhan vien (sao luu khong dung toi) - GD 2.3.4.3
if not defined DU_PHONG set "DU_PHONG=3000"
rem  - FIRESTORE_EMULATOR_HOST : CHI dat khi dien tap tren Emulator (vd 127.0.0.1:8094)
if not defined TEP_KHOA set "TEP_KHOA=%LOCALAPPDATA%\ARCOTEK\sao-luu-khoa.dpapi"
rem if not defined GOOGLE_APPLICATION_CREDENTIALS set "GOOGLE_APPLICATION_CREDENTIALS=C:\ARCOTEK-BAO-MAT\tai-khoan-sao-luu.json"
if not exist "%THU_MUC%" mkdir "%THU_MUC%" 2>nul
exit /b 0
