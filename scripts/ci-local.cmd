@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0ci-local.ps1" %*
exit /b %ERRORLEVEL%
