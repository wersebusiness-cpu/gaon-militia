@echo off
title Gaon Militia - Launcher
cd /d "%~dp0"

echo ==================================================
echo   GAON MILITIA - Starting / Opening Game...
echo ==================================================

:: Check if server is already listening on port 8080
netstat -ano | findstr ":8080 " | findstr "LISTENING" >nul 2>&1
if %ERRORLEVEL%==0 (
    echo Server already running on port 8080! Opening browser...
    start "" "http://localhost:8080"
    timeout /t 2 >nul
    exit /b 0
)

:: Start browser shortly after Python server starts
start "" cmd /c "timeout /t 2 >nul && start http://localhost:8080"

:: Prefer python, fallback to py -3
where python >nul 2>&1
if %ERRORLEVEL%==0 (
    python server.py
) else (
    where py >nul 2>&1
    if %ERRORLEVEL%==0 (
        py -3 server.py
    ) else (
        echo Python not found! Opening standalone offline version...
        start "" "%~dp0PLAY_OFFLINE.html"
    )
)
pause
