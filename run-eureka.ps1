$ErrorActionPreference = "SilentlyContinue"
$root = "C:\Users\padal\OneDrive\Desktop\SOAproj"
$logDir = "$root\logs"
if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }
$java = "C:\Program Files\Java\jdk-25\bin\java.exe"

# Kill any existing process on 8777
$netstat = netstat -ano | Select-String ":8777\s+.*LISTENING"
if ($netstat) {
    if ($netstat -match "LISTENING\s+(\d+)") {
        Stop-Process -Id [int]$matches[1] -Force -ErrorAction SilentlyContinue
    }
}

Write-Host "Starting Eureka Server on port 8777..."
$proc = Start-Process -FilePath $java `
    -ArgumentList @("-Xms128m", "-Xmx256m", "-jar", "$root\spring-microservices\eurekaserverapp\target\eurekaserverapp-0.0.1-SNAPSHOT.jar", "--logging.file.name=$logDir\eureka.log") `
    -PassThru

# Wait for Eureka to bind to 8777
for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Seconds 1
    try {
        $tcp = New-Object System.Net.Sockets.TcpClient
        $iar = $tcp.BeginConnect("127.0.0.1", 8777, $null, $null)
        if ($iar.AsyncWaitHandle.WaitOne(300) -and $tcp.Connected) {
            $tcp.EndConnect($iar)
            $tcp.Close()
            Write-Host "EUREKA_BOUND_AND_RUNNING"
            break
        }
        $tcp.Close()
    } catch {}
}

# Keep the process supervisor alive
while ($true) {
    Start-Sleep -Seconds 60
}
