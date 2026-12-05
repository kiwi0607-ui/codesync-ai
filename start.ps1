
$ErrorActionPreference = "Stop"

$ROOT = $PSScriptRoot

Set-Location $ROOT

Write-Host "====================================" -ForegroundColor Cyan
Write-Host "       CodeSync AI Launcher" -ForegroundColor Cyan
Write-Host "====================================" -ForegroundColor Cyan

$stateFile = Join-Path $ROOT ".codesync-processes.json"

if (Test-Path $stateFile) {
    throw "Startup state already exists. Run stop.ps1 first."
}

$script:services = @()

function Test-Port($port) {
    return [bool](Get-NetTCPConnection `
        -LocalPort $port `
        -State Listen `
        -ErrorAction SilentlyContinue)
}

function Start-CodeSyncService {
    param(
        [string]$Name,
        [string]$Folder,
        [string]$Command,
        [int]$Port
    )

    if (Test-Port $Port) {
        Write-Host "$Name - Port $Port already occupied; skipping" `
            -ForegroundColor Yellow
        return
    }

    $process = Start-Process `
        -FilePath "powershell.exe" `
        -ArgumentList @(
            "-NoProfile",
            "-NoExit",
            "-Command",
            $Command
        ) `
        -WorkingDirectory $Folder `
        -PassThru

    $script:services += @{
        name = $Name
        pid = $process.Id
        startedAt = $process.StartTime.ToString("o")
        port = $Port
    }

    ConvertTo-Json -InputObject @($script:services) |
        Set-Content $stateFile

    Write-Host "$Name - Launched" -ForegroundColor Green
}

# Check Docker

docker info --format "{{.ServerVersion}}" 2>$null

if ($LASTEXITCODE -ne 0) {
    throw "Start Docker Desktop and try again."
}

# Start Redis

Write-Host "Checking Redis..." -ForegroundColor Yellow

docker start codesync-redis | Out-Null

if ($LASTEXITCODE -ne 0) {
    throw "Could not start Redis."
}

$redisReady = $false

for ($i = 0; $i -lt 20; $i++) {
    $pong = docker exec codesync-redis redis-cli PING 2>$null

    if ($pong -eq "PONG") {
        $redisReady = $true
        break
    }

    Start-Sleep -Seconds 1
}

if (-not $redisReady) {
    throw "Redis is not responding."
}

Write-Host "Redis - Ready" -ForegroundColor Green

# Check PostgreSQL

if (-not (Test-Port 5432)) {
    throw "PostgreSQL is not listening on port 5432."
}

Write-Host "PostgreSQL port - Available" -ForegroundColor Green

# Start Ollama if required

if (-not (Test-Port 11434)) {
    Start-CodeSyncService `
        -Name "Ollama" `
        -Folder $ROOT `
        -Command 'ollama serve' `
        -Port 11434
}
else {
    Write-Host "Ollama port - Available" -ForegroundColor Green
}

# Start FastAPI backend

Start-CodeSyncService `
    -Name "FastAPI Backend" `
    -Folder (Join-Path $ROOT "backend") `
    -Command '.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000' `
    -Port 8000

Start-Sleep -Seconds 3

# Start Realtime Server A

Start-CodeSyncService `
    -Name "Realtime Server A" `
    -Folder (Join-Path $ROOT "realtime-server") `
    -Command '$env:PORT="1234"; node server.js' `
    -Port 1234

# Start Realtime Server B

Start-CodeSyncService `
    -Name "Realtime Server B" `
    -Folder (Join-Path $ROOT "realtime-server") `
    -Command '$env:PORT="1235"; node server.js' `
    -Port 1235

# Start Frontend A

Start-CodeSyncService `
    -Name "Frontend A" `
    -Folder (Join-Path $ROOT "frontend") `
    -Command '$env:VITE_WS_URL="ws://127.0.0.1:1234"; npm run dev -- --port 5173 --strictPort' `
    -Port 5173

# Start Frontend B

Start-CodeSyncService `
    -Name "Frontend B" `
    -Folder (Join-Path $ROOT "frontend") `
    -Command '$env:VITE_WS_URL="ws://127.0.0.1:1235"; npm run dev -- --port 5174 --strictPort' `
    -Port 5174

Write-Host ""
Write-Host "====================================" -ForegroundColor Cyan
Write-Host "Service launch commands completed" -ForegroundColor Green
Write-Host "Run status.ps1 to verify readiness"
Write-Host "====================================" -ForegroundColor Cyan

Write-Host "Frontend A : http://localhost:5173"
Write-Host "Frontend B : http://localhost:5174"
Write-Host "Backend    : http://127.0.0.1:8000/docs"
Write-Host "Realtime A : ws://127.0.0.1:1234"
Write-Host "Realtime B : ws://127.0.0.1:1235"
Write-Host "Ollama     : http://127.0.0.1:11434"
