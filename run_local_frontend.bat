@echo off
title CampusFlow Frontend (Port 3000)
cd /d "%~dp0frontend"
echo ========================================================
echo   Starting CampusFlow Next.js Frontend on http://localhost:3000
echo ========================================================
echo.
npm run dev
pause
