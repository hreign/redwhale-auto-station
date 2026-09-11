# RedWhale Auto Station Setup Script (PowerShell)
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force
$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function Write-Color {
    param([string]$Text, [string]$Color = "White")
    Write-Host $Text -ForegroundColor $Color
}

$uvSources = @(
    @{Name="Tsinghua"; Url="https://pypi.tuna.tsinghua.edu.cn/simple"},
    @{Name="Aliyun"; Url="https://mirrors.aliyun.com/pypi/simple"},
    @{Name="Tencent"; Url="https://mirrors.cloud.tencent.com/pypi/simple"}
)

$uvMirror = $null

Clear-Host
Write-Color "=========================================" Cyan
Write-Color "   RedWhale Auto Station Setup" White
Write-Color "=========================================" Cyan
Write-Host ""

Write-Color "=========================================" Cyan
Write-Color "[1/4] Checking Python..." Cyan
Write-Color "=========================================" Cyan

$pythonFound = $false
foreach ($cmd in @("python", "python3", "py")) {
    try {
        $ver = & $cmd --version 2>&1
        if ($LASTEXITCODE -eq 0 -or $ver -match "Python") {
            Write-Color "Python already installed: $ver" Green
            $pythonFound = $true
            break
        }
    } catch {}
}

if (-not $pythonFound) {
    Write-Color "Python not found, installing..." Yellow
    $pyUrl = "https://mirrors.huaweicloud.com/python/3.14.6/python-3.14.6.exe"
    $installer = "$env:TEMP\python-installer.exe"
    try {
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        Invoke-WebRequest -Uri $pyMirror.Url -OutFile $installer -UseBasicParsing
        Start-Process -FilePath $installer -ArgumentList "/quiet","InstallAllUsers=0","PrependPath=1","Include_test=0" -Wait
        Remove-Item -Path $installer -Force -ErrorAction SilentlyContinue
        $machinePath = [System.Environment]::GetEnvironmentVariable("Path", "Machine")
        $userPath = [System.Environment]::GetEnvironmentVariable("Path", "User")
        $env:Path = "$userPath;$machinePath"
        Write-Color "Python installed!" Green
    } catch {
        Write-Color "Install failed! Please install manually: https://www.python.org/downloads/" Red
        Read-Host "Press Enter to exit"
        exit 1
    }
}
Write-Host ""

Write-Color "=========================================" Cyan
Write-Color "[2/4] Checking uv..." Cyan
Write-Color "=========================================" Cyan

$uvFound = $false
try {
    $ver = uv --version 2>&1
    if ($ver -match "\d+\.\d+") {
        Write-Color "uv already installed: $ver" Green
        $uvFound = $true
    }
} catch {}

if (-not $uvFound) {
    Write-Color "uv not found." Yellow
    Write-Host ""
    Write-Color "[Select uv Mirror]" Cyan
    Write-Host ""
    for ($i = 0; $i -lt $uvSources.Count; $i++) {
        $num = $i + 1
        $tag = if ($i -eq 0) { " (Recommended)" } else { "" }
        Write-Color "  $num. $($uvSources[$i].Name)$tag" White
    }
    Write-Host ""
    
    do {
        $uvChoice = Read-Host "Select (1-3)"
        if ([string]::IsNullOrEmpty($uvChoice)) { $uvChoice = "1" }
    } while ($uvChoice -notmatch '^[1-3]$')
    
    $uvIdx = [int]$uvChoice - 1
    $uvMirror = $uvSources[$uvIdx]
    Write-Color "Selected: $($uvMirror.Name)" Green
    
    $env:UV_INDEX_URL = $uvMirror.Url
    try {
        Invoke-RestMethod -Uri "https://astral.sh/uv/install.ps1" | Invoke-Expression
        $localBin = "$env:USERPROFILE\.local\bin"
        if ($env:Path -notlike "*$localBin*") { $env:Path = "$localBin;$env:Path" }
        Write-Color "uv installed!" Green
    } catch {
        try {
            python -m pip install uv --index-url $uvMirror.Url
            Write-Color "uv installed!" Green
        } catch {
            Write-Color "Install failed! Please install manually: pip install uv --index-url $($uvMirror.Url)" Red
            Read-Host "Press Enter to exit"
            exit 1
        }
    }
}
Write-Host ""

Write-Color "=========================================" Cyan
Write-Color "[3/4] Getting project code..." Cyan
Write-Color "=========================================" Cyan
Write-Color "Project code ready" White
Write-Host ""

Write-Color "=========================================" Cyan
Write-Color "[4/4] Installing dependencies..." Cyan
Write-Color "=========================================" Cyan
if (Test-Path "bridge\pyproject.toml") {
    if ($null -ne $uvMirror) {
        $env:UV_INDEX_URL = $uvMirror.Url
    }
    Push-Location bridge
    uv sync
    Pop-Location
    Write-Color "Python dependencies installed!" Green
} else {
    Write-Color "bridge\pyproject.toml not found" Yellow
}
Write-Host ""

Write-Color "Installing Node.js dependencies..." Cyan
try {
    pnpm install
    Write-Color "Node.js dependencies installed!" Green
} catch {
    Write-Color "pnpm not found, please install pnpm first: npm install -g pnpm" Yellow
}
Write-Host ""

Write-Color "=========================================" Cyan
Write-Color "[5/5] Creating default folders..." Cyan
Write-Color "=========================================" Cyan
$dirs = @(
    "$PSScriptRoot\server\materials\images",
    "$PSScriptRoot\server\data",
    "$PSScriptRoot\server\tasks"
)
foreach ($dir in $dirs) {
    if (-not (Test-Path $dir)) {
        New-Item -ItemType Directory -Path $dir -Force | Out-Null
    }
}
Write-Color "Default folders created!" Green
Write-Host ""

Write-Color "=========================================" Cyan
Write-Color "   Setup Complete!" Green
Write-Color "=========================================" Cyan
Write-Host ""
Write-Color "[IMPORTANT] Please install browser extension first:" Yellow
Write-Color "  Extension is in project extension/ directory" White
Write-Color "  Install: Open Chrome - Extensions - Load unpacked" White
Write-Color "  Select extension/ directory" White
Write-Host ""
Write-Color "Start command: rwhale.bat start" Yellow
Write-Color "URL: http://localhost:12580" White
Write-Host ""
Read-Host "Press Enter to exit"
