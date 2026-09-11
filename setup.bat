@echo off
setlocal

title RedWhale Auto Station Setup

echo ========================================
echo    RedWhale Auto Station Setup
echo ========================================
echo.

echo ========================================
echo [1/4] Checking Python...
echo ========================================
python --version >nul 2>&1
if %errorlevel% equ 0 goto :python_ok
python3 --version >nul 2>&1
if %errorlevel% equ 0 goto :python_ok
py --version >nul 2>&1
if %errorlevel% equ 0 goto :python_ok

echo Python not found, installing...
echo Downloading Python 3.14...
if "%PROCESSOR_ARCHITECTURE%"=="AMD64" (
    curl -L -o python-installer.exe "https://mirrors.huaweicloud.com/python/3.14.6/python-3.14.6-amd64.exe"
) else (
    curl -L -o python-installer.exe "https://mirrors.huaweicloud.com/python/3.14.6/python-3.14.6.exe"
)
if %errorlevel% neq 0 (
    echo Download failed! Please install Python manually
    pause
    exit /b 1
)
echo Installing Python...
python-installer.exe /quiet InstallAllUsers=0 PrependPath=1 Include_test=0
del python-installer.exe 2>nul
echo Refreshing PATH for current session...
for /f "tokens=2*" %%a in ('reg query "HKCU\Environment" /v Path 2^>nul') do set "USER_PATH=%%b"
for /f "tokens=2*" %%a in ('reg query "HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment" /v Path 2^>nul') do set "SYS_PATH=%%b"
set "PATH=%SYS_PATH%;%USER_PATH%"
echo Python installed!

:python_ok
python --version 2>nul || python3 --version 2>nul || py --version 2>nul
echo.

echo ========================================
echo [2/4] Checking uv...
echo ========================================
uv --version >nul 2>&1
if %errorlevel% equ 0 (
    uv --version
    goto :uv_ok
)

echo uv not found.
echo.
echo [Select uv Mirror]
echo.
echo   1. Tsinghua (Recommended)
echo   2. Aliyun
echo   3. Tencent
echo.
set /p "uv_choice=Select (1-3): "
if "%uv_choice%"=="" set uv_choice=1
if "%uv_choice%"=="1" set "UV_URL=https://pypi.tuna.tsinghua.edu.cn/simple"
if "%uv_choice%"=="2" set "UV_URL=https://mirrors.aliyun.com/pypi/simple"
if "%uv_choice%"=="3" set "UV_URL=https://mirrors.cloud.tencent.com/pypi/simple"
echo Installing uv...
python -m pip install uv --index-url %UV_URL%
if %errorlevel% neq 0 (
    echo uv install failed!
    pause
    exit /b 1
)
for /f "delims=" %%i in ('python -c "import sysconfig; print(sysconfig.get_path('Scripts'))"') do set "PYTHON_SCRIPTS=%%i"
set "PATH=%PYTHON_SCRIPTS%;%PATH%"
uv --version >nul 2>&1
if %errorlevel% neq 0 (
    for /f "delims=" %%i in ('python -c "import sysconfig; print(sysconfig.get_path('Scripts', 'user'))"') do set "PYTHON_USER_SCRIPTS=%%i"
    set "PATH=%PYTHON_USER_SCRIPTS%;%PATH%"
)
echo uv installed!

:uv_ok
echo.

echo ========================================
echo [3/4] Installing dependencies...
echo ========================================
if not exist "bridge\pyproject.toml" (
    echo bridge\pyproject.toml not found
    pause
    exit /b 1
)
if not defined UV_URL set "UV_URL=https://pypi.tuna.tsinghua.edu.cn/simple"
set "UV_INDEX_URL=%UV_URL%"
cd bridge
uv sync
cd ..
if %errorlevel% neq 0 (
    echo.
    echo Python dependencies install failed!
    echo Please check the error messages above.
    pause
    exit /b 1
)
echo Python dependencies installed!
echo.

echo Installing Node.js dependencies...
call pnpm install
if %errorlevel% neq 0 (
    echo.
    echo Node.js dependencies install failed!
    echo Please install pnpm first: npm install -g pnpm
    pause
    exit /b 1
)
echo Node.js dependencies installed!
echo.

echo ========================================
echo [4/4] Creating default folders...
echo ========================================
if not exist "%~dp0server\materials\images" mkdir "%~dp0server\materials\images"
if not exist "%~dp0server\data" mkdir "%~dp0server\data"
if not exist "%~dp0server\tasks" mkdir "%~dp0server\tasks"
echo Default folders created!
echo.

echo ========================================
echo    Setup Complete!
echo ========================================
echo.
echo IMPORTANT: Please install browser extension first:
echo   Extension is in project extension/ directory
echo   Install: Open Chrome - Extensions - Load unpacked
echo   Select extension/ directory
echo.
echo Start command:
echo   rwhale.bat start
echo.
echo URL: http://localhost:12580
echo.
pause
