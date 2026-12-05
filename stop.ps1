
$ROOT = $PSScriptRoot

$stateFile = Join-Path $ROOT ".codesync-processes.json"

Write-Host "====================================" -ForegroundColor Cyan
Write-Host "       CodeSync AI Shutdown" -ForegroundColor Cyan
Write-Host "====================================" -ForegroundColor Cyan

if (-not (Test-Path $stateFile)) {
    Write-Host "No launcher-managed services recorded."
    return
}

$services = @(Get-Content $stateFile -Raw | ConvertFrom-Json)

Write-Host "Save your work before stopping services." `
    -ForegroundColor Yellow

Write-Host "Press Ctrl+C in the launched service windows."
Write-Host "Stop both realtime servers before FastAPI."
Write-Host "Wait for graceful shutdown completion."

$remaining = @()

foreach ($service in $services) {

    $process = Get-Process `
        -Id $service.pid `
        -ErrorAction SilentlyContinue

    if ($process -and
        $process.StartTime.ToString("o") -eq $service.startedAt) {

        $listening = Get-NetTCPConnection `
            -LocalPort $service.port `
            -State Listen `
            -ErrorAction SilentlyContinue

        if ($listening) {
            Write-Host "$($service.name) - Still running" `
                -ForegroundColor Yellow

            $remaining += $service
            continue
        }

        Stop-Process -Id $process.Id -ErrorAction SilentlyContinue
    }

    Write-Host "$($service.name) - Stopped or not listening" `
        -ForegroundColor Green
}

if ($remaining.Count -eq 0) {
    Remove-Item $stateFile -Force

    Write-Host "Launcher cleanup completed." `
        -ForegroundColor Green
}
else {
    ConvertTo-Json -InputObject @($remaining) |
        Set-Content $stateFile

    Write-Host "Stop remaining services and run stop.ps1 again." `
        -ForegroundColor Yellow
}

Write-Host "Redis and PostgreSQL have been left running."
