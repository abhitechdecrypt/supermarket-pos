@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0dev-local.ps1" %*
exit /b %ERRORLEVEL%
