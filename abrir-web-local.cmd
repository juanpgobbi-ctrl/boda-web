@echo off
rem Double-click to open the wedding website on this computer (full version, with replies and admin).
rem Leave this window open while you look at the site; close it to stop.
cd /d "%~dp0"
title Boda web - local (no cierres esta ventana)
start "" cmd /c "timeout /t 12 >nul && start http://localhost:8788/es/"
npm run cf:dev
pause
