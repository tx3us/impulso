@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0install-sdk.ps1"
if errorlevel 1 echo Configuracao nao concluida. Confira a mensagem acima.
pause
