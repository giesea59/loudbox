@echo off
title Install Loudbox
echo Installing Loudbox. The first time, this downloads its tools (about 260 MB).
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0files\install.ps1" %*
if errorlevel 1 (
  echo.
  echo Something went wrong. The message above says what.
)
echo.
pause
