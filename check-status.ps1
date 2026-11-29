$ports = @(
    @{ Port = 8777; Service = "Eureka Discovery Server"; Url = "http://localhost:8777" },
    @{ Port = 8080; Service = "API Gateway"; Url = "http://localhost:8080" },
    @{ Port = 8081; Service = "Catalog Service"; Url = "http://localhost:8081" },
    @{ Port = 8082; Service = "Circulation Service"; Url = "http://localhost:8082" },
    @{ Port = 8083; Service = "Digital Resource Service"; Url = "http://localhost:8083" },
    @{ Port = 2029; Service = "User Service"; Url = "http://localhost:2029" }
)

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

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " E-Library Microservices Mesh Status Check" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

foreach ($p in $ports) {
    if (Test-PortOpen $p.Port) {
        try {
            $resp = Invoke-RestMethod -Uri $p.Url -TimeoutSec 3 -ErrorAction Stop
            Write-Host "  [ONLINE & RESPONDING] $($p.Service) (Port $($p.Port)) -> $($resp.service)" -ForegroundColor Green
        } catch {
            Write-Host "  [LISTENING]           $($p.Service) (Port $($p.Port))" -ForegroundColor Yellow
        }
    } else {
        Write-Host "  [OFFLINE]             $($p.Service) (Port $($p.Port))" -ForegroundColor Red
    }
}
