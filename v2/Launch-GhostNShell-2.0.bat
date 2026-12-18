@echo off
call "%~dp0..\Start-GhostShell.bat" -Mode desktop %*
exit /b %ERRORLEVEL%
