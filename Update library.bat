@echo off
title Update music library
echo Updating your music library. This downloads new playlist songs when you're online,
echo then refreshes the player. Leave this window open until it says "Library ready".
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0build-library.ps1" %*
echo.
echo Reopen or refresh the Loudbox window to see the changes.
pause
