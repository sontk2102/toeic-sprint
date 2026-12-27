@echo off
chcp 65001 >nul
title TOEIC Sprint
cd /d "%~dp0"
echo ============================================
echo   TOEIC Sprint - Luyen TOEIC 650
echo ============================================
where python >nul 2>nul
if %errorlevel%==0 (
  set "PY=python"
) else (
  where py >nul 2>nul
  if %errorlevel%==0 (
    set "PY=py"
  ) else (
    echo [LOI] May chua cai Python. Hay cai Python tu https://www.python.org/downloads/
    echo       Nho tick "Add python.exe to PATH" khi cai, roi chay lai file nay.
    pause
    exit /b 1
  )
)
echo Dang khoi dong server tai http://127.0.0.1:8765 ...
start "" http://127.0.0.1:8765
%PY% server.py
pause
