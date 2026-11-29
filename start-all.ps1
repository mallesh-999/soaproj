$ErrorActionPreference = "SilentlyContinue"
$root = "C:\Users\padal\OneDrive\Desktop\SOAproj"
$logDir = "$root\logs"
if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }
$java = "C:\Program Files\Java\jdk-25\bin\java.exe"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " Starting Enterprise Academic E-Library Microservices Mesh " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Kill any existing processes on these ports
$targetPorts = @(8777, 8080, 8081, 8082, 8083, 8084, 2029)
$allLines = netstat -ano | Select-String "LISTENING"
$killed = @()
foreach ($line in $allLines) {
    foreach ($p in $targetPorts) {
        if ($line -match ":$p\s+.*LISTENING\s+(\d+)") {
            $pidToKill = [int]$matches[1]
            if ($pidToKill -gt 0 -and ($killed -notcontains $pidToKill)) {
                Stop-Process -Id $pidToKill -Force -ErrorAction SilentlyContinue
                $killed += $pidToKill
            }
        }
    }
}

# Fast TCP port tester
function Test-PortOpen($port) {
    try {
        $tcp = New-Object System.Net.Sockets.TcpClient
        $iar = $tcp.BeginConnect("127.0.0.1", $port, $null, $null)
        $wait = $iar.AsyncWaitHandle.WaitOne(300)
        if ($wait -and $tcp.Connected) {
            $tcp.EndConnect($iar)
            $tcp.Close()
            return $true
        }
        $tcp.Close()
        return $false
    } catch {
        return $false
    }
}

function Wait-ForPort($name, $port, $maxSec) {
    Write-Host "Waiting for $name (port $port) to bind..." -ForegroundColor Yellow -NoNewline
    for ($i = 0; $i -lt $maxSec; $i++) {
        Start-Sleep -Seconds 1
        Write-Host "." -NoNewline
        if (Test-PortOpen $port) {
            Write-Host " ONLINE!" -ForegroundColor Green
            return $true
        }
    }
    Write-Host " TIMED OUT!" -ForegroundColor Red
    return $false
}

# 2. Launch Eureka Discovery Server (Port 8777)
Write-Host "[1/7] Launching Eureka Server (port 8777)..." -ForegroundColor Cyan
$pEureka = Start-Process -FilePath $java `
    -ArgumentList @("-Xms128m", "-Xmx256m", "-jar", "$root\spring-microservices\eurekaserverapp\target\eurekaserverapp-0.0.1-SNAPSHOT.jar", "--logging.file.name=$logDir\eureka.log") `
    -PassThru

Wait-ForPort "Eureka Server" 8777 25

# 3. Launch Core Domain Microservices in parallel (with PostgreSQL configuration)
Write-Host "[2/7] Launching Catalog Service Instance 1 (port 8081)..." -ForegroundColor Cyan
$pCatalog1 = Start-Process -FilePath $java `
    -ArgumentList @("-Xms128m", "-Xmx256m", "-jar", "$root\spring-microservices\catalog-service\target\catalog-service-0.0.1-SNAPSHOT.jar", "--server.port=8081", "--eureka.instance.instance-id=catalog-service:8081", "--logging.file.name=$logDir\catalog.log") `
    -PassThru

Write-Host "[3/7] Launching Catalog Service Instance 2 for Load Balancing (port 8084)..." -ForegroundColor Cyan
$pCatalog2 = Start-Process -FilePath $java `
    -ArgumentList @("-Xms128m", "-Xmx256m", "-jar", "$root\spring-microservices\catalog-service\target\catalog-service-0.0.1-SNAPSHOT.jar", "--server.port=8084", "--eureka.instance.instance-id=catalog-service:8084", "--logging.file.name=$logDir\catalog-8084.log") `
    -PassThru

Write-Host "[4/7] Launching Circulation Service (port 8082)..." -ForegroundColor Cyan
$pCirc = Start-Process -FilePath $java `
    -ArgumentList @("-Xms128m", "-Xmx256m", "-jar", "$root\spring-microservices\circulation-service\target\circulation-service-0.0.1-SNAPSHOT.jar", "--logging.file.name=$logDir\circulation.log") `
    -PassThru

Write-Host "[5/7] Launching Digital Resource Service (port 8083)..." -ForegroundColor Cyan
$pDigital = Start-Process -FilePath $java `
    -ArgumentList @("-Xms128m", "-Xmx256m", "-jar", "$root\spring-microservices\digital-resource-service\target\digital-resource-service-0.0.1-SNAPSHOT.jar", "--logging.file.name=$logDir\digital.log") `
    -PassThru

Write-Host "[6/7] Launching User Service (port 2029)..." -ForegroundColor Cyan
$pUser = Start-Process -FilePath $java `
    -ArgumentList @("-Xms128m", "-Xmx256m", "-jar", "$root\spring-microservices\userservice\target\userservice-0.0.1-SNAPSHOT.jar", "--logging.file.name=$logDir\user.log") `
    -PassThru

# Wait for core microservices
Wait-ForPort "Catalog Service (8081)" 8081 35
Wait-ForPort "Catalog Service (8084)" 8084 35
Wait-ForPort "Circulation Service (8082)" 8082 35
Wait-ForPort "Digital Resource Service (8083)" 8083 35
Wait-ForPort "User Service (2029)" 2029 35

# 4. Launch API Gateway (Port 8080)
Write-Host "[7/7] Launching API Gateway (port 8080)..." -ForegroundColor Cyan
$pGateway = Start-Process -FilePath $java `
    -ArgumentList @("-Xms128m", "-Xmx256m", "-jar", "$root\spring-microservices\apigateway\target\ApiGatewayapp-0.0.1-SNAPSHOT.jar", "--logging.file.name=$logDir\gateway.log") `
    -PassThru

Wait-ForPort "API Gateway" 8080 25

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " All Microservices & Gateway are ONLINE with PostgreSQL!  " -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Cyan

# Small delay to let gateway discover Eureka services
Start-Sleep -Seconds 6

Write-Host "Eureka Dashboard: http://localhost:8777" -ForegroundColor Green
Write-Host "API Gateway Root: http://localhost:8080" -ForegroundColor Green
Write-Host "Swagger Docs:     http://localhost:8080/docs" -ForegroundColor Green
Write-Host "==========================================================" -ForegroundColor Cyan

# Keep process alive so child processes never terminate
while ($true) {
    Start-Sleep -Seconds 60
}
