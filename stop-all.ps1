$ErrorActionPreference = "SilentlyContinue"
Write-Host "Stopping all running E-Library microservices..." -ForegroundColor Yellow

$allLines = netstat -ano | Select-String "LISTENING"
$ports = @(8777, 8080, 8081, 8082, 8083, 2029)
$killedPids = @()

foreach ($line in $allLines) {
    foreach ($port in $ports) {
        if ($line -match ":$port\s+.*LISTENING\s+(\d+)") {
            $pidToKill = [int]$matches[1]
            if ($pidToKill -gt 0 -and ($killedPids -notcontains $pidToKill)) {
                Write-Host "Killing process on port $port (PID $pidToKill)..." -ForegroundColor Red
                Stop-Process -Id $pidToKill -Force -ErrorAction SilentlyContinue
                $killedPids += $pidToKill
            }
        }
    }
}

Write-Host "All microservices stopped." -ForegroundColor Green
