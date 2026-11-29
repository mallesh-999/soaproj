@echo off
setlocal EnableDelayedExpansion

set "ROOT=C:\Users\padal\OneDrive\Desktop\SOAproj"
set "LOGDIR=%ROOT%\logs"
if not exist "%LOGDIR%" mkdir "%LOGDIR%"
set "JAVA_CMD=C:\Program Files\Java\jdk-25\bin\java.exe"

echo ==========================================================
echo  Enterprise Academic E-Library Microservices Mesh
echo ==========================================================

echo Stopping any running instances...
for %%P in (8777 8080 8081 8082 8083 2029) do (
    for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":%%P" ^| findstr "LISTENING"') do (
        taskkill /F /PID %%a >nul 2>&1
    )
)

echo [1/6] Starting Eureka Discovery Server (Port 8777)...
start "Eureka-Server" /B "%JAVA_CMD%" -jar "%ROOT%\spring-microservices\eurekaserverapp\target\eurekaserverapp-0.0.1-SNAPSHOT.jar" > "%LOGDIR%\eureka.log" 2>&1

echo Waiting for Eureka to bind port 8777...
:wait_eureka
timeout /t 2 /nobreak >nul
netstat -aon | findstr ":8777" | findstr "LISTENING" >nul
if errorlevel 1 (
    echo ...waiting for Eureka...
    goto wait_eureka
)
echo Eureka Server is ONLINE on port 8777!

echo [2/6] Starting Catalog Service (Port 8081)...
start "Catalog-Service" /B "%JAVA_CMD%" -jar "%ROOT%\spring-microservices\catalog-service\target\catalog-service-0.0.1-SNAPSHOT.jar" > "%LOGDIR%\catalog.log" 2>&1

echo [3/6] Starting Circulation Service (Port 8082)...
start "Circulation-Service" /B "%JAVA_CMD%" -jar "%ROOT%\spring-microservices\circulation-service\target\circulation-service-0.0.1-SNAPSHOT.jar" > "%LOGDIR%\circulation.log" 2>&1

echo [4/6] Starting Digital Resource Service (Port 8083)...
start "Digital-Service" /B "%JAVA_CMD%" -jar "%ROOT%\spring-microservices\digital-resource-service\target\digital-resource-service-0.0.1-SNAPSHOT.jar" > "%LOGDIR%\digital.log" 2>&1

echo [5/6] Starting User Service (Port 2029)...
start "User-Service" /B "%JAVA_CMD%" -jar "%ROOT%\spring-microservices\userservice\target\userservice-0.0.1-SNAPSHOT.jar" > "%LOGDIR%\user.log" 2>&1

echo Waiting 5 seconds before starting API Gateway...
timeout /t 5 /nobreak >nul

echo [6/6] Starting API Gateway (Port 8080)...
start "API-Gateway" /B "%JAVA_CMD%" -jar "%ROOT%\spring-microservices\apigateway\target\ApiGatewayapp-0.0.1-SNAPSHOT.jar" > "%LOGDIR%\gateway.log" 2>&1

echo ==========================================================
echo All 6 microservices have been launched in background!
echo Eureka:   http://localhost:8777
echo Gateway:  http://localhost:8080
echo ==========================================================
