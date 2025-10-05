@echo off
echo ========================================
echo Upload Kama Chat to VPS
echo ========================================
echo.

REM Configuration
set /p VPS_IP="Enter your VPS IP address: "
set /p VPS_USER="Enter VPS username (default: root): " || set VPS_USER=root

echo.
echo Uploading files to %VPS_USER%@%VPS_IP%:/var/www/kamachat
echo.

REM Upload using SCP (requires OpenSSH on Windows)
scp -r . %VPS_USER%@%VPS_IP%:/var/www/kamachat

echo.
echo ========================================
echo Upload Complete!
echo ========================================
echo.
echo Next steps:
echo 1. SSH into your VPS: ssh %VPS_USER%@%VPS_IP%
echo 2. Run deployment script: cd /var/www/kamachat && chmod +x deploy_vps.sh && ./deploy_vps.sh
echo.

pause

