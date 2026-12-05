
Write-Host "====================================" -ForegroundColor Cyan
Write-Host "       CodeSync AI Health Monitor" -ForegroundColor Cyan
Write-Host "====================================" -ForegroundColor Cyan

function Check-Service($name, $port) {

    $connection = Get-NetTCPConnection `
        -LocalPort $port `
        -State Listen `
        -ErrorAction SilentlyContinue

    if ($connection) {
        Write-Host "$name ($port) - LISTENING" `
            -ForegroundColor Green
    }
    else {
        Write-Host "$name ($port) - OFFLINE" `
            -ForegroundColor Red
    }
}

Check-Service "PostgreSQL" 5432
Check-Service "Redis" 6379
Check-Service "FastAPI Backend" 8000
Check-Service "Realtime Server A" 1234
Check-Service "Realtime Server B" 1235
Check-Service "Frontend A" 5173
Check-Service "Frontend B" 5174
Check-Service "Ollama" 11434

Write-Host ""
Write-Host "Distributed Server Health" -ForegroundColor Cyan

foreach ($port in @(1234, 1235)) {

    try {

        $health = Invoke-RestMethod `
            -Uri "http://127.0.0.1:$port/health" `
            -TimeoutSec 5

        Write-Host "Server $port - $($health.status)" `
            -ForegroundColor Green

        $health.distributed | ConvertTo-Json -Depth 5

    }
    catch {

        Write-Host "Server $port - Unhealthy or unavailable" `
            -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "Redis Health" -ForegroundColor Cyan

docker exec codesync-redis redis-cli PING

Write-Host ""
Write-Host "Ollama Models" -ForegroundColor Cyan

ollama list
