@echo off
rem Saves the TextBee secrets (you type them when asked), then redeploys the SMS functions.
cd /d "%~dp0.."
call npx firebase-tools functions:secrets:set TEXTBEE_API_KEY --project water-shell || exit /b 1
call npx firebase-tools functions:secrets:set TEXTBEE_DEVICE_ID --project water-shell || exit /b 1
set FUNCTIONS_DISCOVERY_TIMEOUT=60
call npx firebase-tools deploy --project water-shell --only "functions:processSmsQueue,functions:processScheduledWork,functions:onServiceBookingCreated"
