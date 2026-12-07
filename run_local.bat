@echo off
title CampusFlow Local Launcher
echo ========================================================
echo   Launching CampusFlow Locally (Backend + Frontend)
echo ========================================================
echo.
echo 1. Starting Backend in a new window (http://localhost:8000)...
start "CampusFlow Backend" cmd /k "%~dp0run_local_backend.bat"

timeout /t 3 /nobreak >nul

echo 2. Starting Frontend in a new window (http://localhost:3000)...
start "CampusFlow Frontend" cmd /k "%~dp0run_local_frontend.bat"

echo.
echo ========================================================
echo   CampusFlow is launching!
echo   Frontend: http://localhost:3000
echo   Backend:  http://localhost:8000/docs
echo ========================================================
echo.
echo Keep the backend and frontend terminal windows open.
echo.
