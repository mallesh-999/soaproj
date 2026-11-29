@echo off
echo Stopping all running E-Library microservices...
for %%P in (8777 8080 8081 8082 8083 2029) do (
    for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":%%P" ^| findstr "LISTENING"') do (
        echo Killing process on port %%P (PID %%a)...
        taskkill /F /PID %%a >nul 2>&1
    )
)
echo All services stopped.
