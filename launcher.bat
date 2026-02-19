@echo off
echo ==========================================
echo Starting Email Validity ^& Broadcast App...
echo ==========================================

:: Start the backend server
echo Starting Server...
start "Email Explorer Server" /D "server" cmd /k "npm start"

:: Start the frontend client
echo Starting Client...
start "Email Explorer Client" /D "client" cmd /k "npm run dev"

:: Wait for services to initialize
echo Waiting for services to launch...
timeout /t 5 >nul

:: Open in default browser
echo Opening Application...
start http://localhost:5173

echo ==========================================
echo App Launched!
echo Keep this window open or close it to stop the launcher.
echo Note: Closing this window will NOT stop the server/client windows.
echo ==========================================
pause
