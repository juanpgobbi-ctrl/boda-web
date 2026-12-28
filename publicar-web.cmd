@echo off
rem Double-click to publish the changes in this folder to GitHub (the preview updates by itself).
cd /d "%~dp0"
title Boda web - publicar
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\publish.ps1"
echo.
pause
