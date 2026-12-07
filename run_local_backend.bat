@echo off
title CampusFlow Backend (Port 8000)
cd /d "%~dp0backend"
echo ========================================================
echo   Starting CampusFlow FastAPI Backend on http://localhost:8000
echo ========================================================
echo.
echo [NOTE] In local mode, OTP verification codes will print
echo        directly in this console window when you register!
echo.
d:\kaushik\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
pause
