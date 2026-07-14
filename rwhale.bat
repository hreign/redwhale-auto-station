@echo off
setlocal

set "APP_DIR=%~dp0"
set "PID_FILE=%APP_DIR%.rwhale.pid"
set "BRIDGE_PID_FILE=%APP_DIR%.bridge.pid"
set "HOST=0.0.0.0"
set "PORT=12580"

if not exist "%APP_DIR%main.py" (
    echo [Error] main.py not found, please run in project directory
    exit /b 1
)

if not exist "%APP_DIR%.venv\Scripts\python.exe" (
    echo [Info] Virtual environment not found, running uv sync...
    cd /d "%APP_DIR%"
    uv sync
)

if "%1"=="start" goto start
if "%1"=="stop" goto stop
if "%1"=="restart" goto restart
if "%1"=="status" goto status
goto help

:start
    if "%2"=="--dev" (
        set "RELOAD_FLAG=--reload"
    ) else (
        set "RELOAD_FLAG="
    )
    call :start_bridge
    call :start_web
    exit /b 0

:start_bridge
    if exist "%BRIDGE_PID_FILE%" (
        set /p OLD_PID=<"%BRIDGE_PID_FILE%"
        taskkill /PID !OLD_PID! /F >nul 2>&1
        del "%BRIDGE_PID_FILE%" 2>nul
    )
    
    taskkill /FI "WINDOWTITLE eq BridgeServer" /F >nul 2>&1
    
    echo [Info] Starting Bridge Server...
    cd /d "%APP_DIR%"
    start "BridgeServer" /B cmd /c ".venv\Scripts\python.exe scripts\bridge_server.py > .bridge.log 2>&1"
    timeout /t 3 /nobreak >nul
    
    if exist "%APP_DIR%.bridge.log" (
        echo [OK] Bridge Server started
    ) else (
        echo [Warning] Bridge Server may have failed to start
    )
    exit /b 0

:start_web
    if exist "%PID_FILE%" (
        set /p OLD_PID=<"%PID_FILE%"
        taskkill /PID !OLD_PID! /F >nul 2>&1
        del "%PID_FILE%" 2>nul
    )
    
    taskkill /FI "WINDOWTITLE eq RedWhaleAutoStation" /F >nul 2>&1
    timeout /t 1 /nobreak >nul
    
    echo [Info] Starting RedWhale Auto Station...
    cd /d "%APP_DIR%"
    start "RedWhaleAutoStation" /B cmd /c ".venv\Scripts\python.exe -m uvicorn main:app --host %HOST% --port %PORT% %RELOAD_FLAG% > .rwhale.log 2>&1"
    timeout /t 3 /nobreak >nul
    
    echo.
    echo [OK] RedWhale Auto Station started
    echo   URL: http://localhost:%PORT%
    echo.
    echo   Check logs if service is not accessible:
    echo     Web: %APP_DIR%.rwhale.log
    echo     Bridge: %APP_DIR%.bridge.log
    exit /b 0

:stop
    echo [Info] Stopping services...
    
    if exist "%PID_FILE%" (
        set /p WEB_PID=<"%PID_FILE%"
        taskkill /PID !WEB_PID! /F >nul 2>&1
        del "%PID_FILE%" 2>nul
    )
    
    if exist "%BRIDGE_PID_FILE%" (
        set /p BRIDGE_PID=<"%BRIDGE_PID_FILE%"
        taskkill /PID !BRIDGE_PID! /F >nul 2>&1
        del "%BRIDGE_PID_FILE%" 2>nul
    )
    
    taskkill /FI "WINDOWTITLE eq BridgeServer" /F >nul 2>&1
    taskkill /FI "WINDOWTITLE eq RedWhaleAutoStation" /F >nul 2>&1
    
    echo [OK] All services stopped
    exit /b 0

:restart
    call :stop
    timeout /t 2 /nobreak >nul
    call :start
    exit /b 0

:status
    echo Service Status:
    echo.
    
    netstat -ano | findstr ":%PORT%" | findstr "LISTENING" >nul 2>&1
    if %errorlevel% equ 0 (
        echo [Running] Web service - http://localhost:%PORT%
    ) else (
        echo [Stopped] Web service
    )
    
    netstat -ano | findstr ":8765" | findstr "LISTENING" >nul 2>&1
    if %errorlevel% equ 0 (
        echo [Running] Bridge Server - port 8765
    ) else (
        echo [Stopped] Bridge Server
    )
    exit /b 0

:help
    echo.
    echo RedWhale Auto Station
    echo.
    echo Usage: rwhale ^<command^> [options]
    echo.
    echo Commands:
    echo   start     Start services
    echo   stop      Stop services
    echo   restart   Restart services
    echo   status    Check status
    echo   help      Show help
    echo.
    echo Options:
    echo   --dev     Enable auto-reload (development mode)
    echo.
    echo Examples:
    echo   rwhale start          Start in production mode
    echo   rwhale start --dev    Start in development mode
    echo.
    exit /b 0
