@echo off
chcp 65001 >nul
title newdrone 戰術板 server
rem 戰術板啟動檔：放在 pages\tactics\，伺服器要從專案根目錄（上兩層）跑
cd /d "%~dp0..\.."

set PY=
where py >nul 2>nul && set PY=py
if not defined PY where python >nul 2>nul && set PY=python

start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep 2; Start-Process 'http://localhost:8767/pages/tactics/index.html'"

echo ============================================
echo   newdrone 戰術板 本機伺服器
echo   兩秒後自動開啟瀏覽器：
echo   http://localhost:8767/pages/tactics/index.html
echo   沒開的話，手動把上面網址貼到瀏覽器即可
echo   ＊關閉此視窗＝停止伺服器＊
echo ============================================
if defined PY (
  %PY% tools\serve.py 8767
) else (
  powershell -NoProfile -ExecutionPolicy Bypass -File "tools\serve.ps1" 8767
)
echo.
echo [!] 伺服器已停止（常見原因：8767 埠被占用——關掉舊視窗再試）
pause
