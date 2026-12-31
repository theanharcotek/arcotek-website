@echo off
chcp 65001 >nul
setlocal EnableExtensions
set "W=%~dp0"
set "H=%~dp0..\..\"
call "%W%_moi-truong.bat" || (pause & exit /b 1)

title ARCOTEK - 13 KIEM TRA O DIA VA BAN DU PHONG
node "%H%quan-ly\dieu-phoi.mjs" trang-thai --cau-hinh "%ARCOTEK_CAU_HINH%" > "%TEMP%\arcotek-tt.json"
node -e "const s=require(process.env.TEMP+'/arcotek-tt.json');console.log('O dia kho: '+(s.oDia?s.oDia.conGiB+' GiB trong ('+s.oDia.pct+'%%)':'?'));console.log('Dung luong kho: '+s.dungLuongKhoMiB+' MiB');for(const d of s.duPhong||[])console.log('Du phong '+d.dich+': '+d.tomTat);if(!(s.duPhong||[]).length)console.log('CHUA CO BAN DU PHONG DOC LAP')"
call "%~dp0_chay-viec.bat" du-phong
exit /b %ERRORLEVEL%
