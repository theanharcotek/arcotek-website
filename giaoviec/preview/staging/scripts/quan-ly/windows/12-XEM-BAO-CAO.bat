@echo off
chcp 65001 >nul
setlocal EnableExtensions
set "W=%~dp0"
set "H=%~dp0..\..\"
call "%W%_moi-truong.bat" || (pause & exit /b 1)

title ARCOTEK - 12 XEM BAO CAO (giao dien quan ly)
echo Mo giao dien quan ly sao luu tren trinh duyet cua MAY NAY. Dong cua so nay de tat giao dien.
for /f "usebackq tokens=* delims=" %%U in (`node -e "const f=require('path').join(require('path').dirname(process.env.ARCOTEK_CAU_HINH),'giao-dien-ma.txt');try{console.log(require('fs').readFileSync(f,'utf8').trim())}catch{console.log('')}"`) do set "MA=%%U"
if defined MA start "" "http://127.0.0.1:8790/?t=%MA%"
node "%H%quan-ly\giao-dien.mjs" --cau-hinh "%ARCOTEK_CAU_HINH%" --cong 8790
pause
