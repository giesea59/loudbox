@echo off
title Make shareable zip
echo Making "Loudbox.zip" in your Downloads folder: the player and its installer,
echo without your songs, likes or settings.
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0share\make-zip.ps1"
echo.
pause
