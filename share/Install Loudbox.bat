@echo off
title Install Loudbox
echo Installing Loudbox. It downloads only the tools this PC doesn't have yet (up to 260 MB).
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0files\install.ps1" %*
if errorlevel 1 (
  echo.
  echo Something went wrong. The message above says what.
)
echo.
pause
