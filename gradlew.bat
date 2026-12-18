@echo off
pushd "%~dp0v2\apps\android" || exit /b 1
call gradlew.bat %*
set "result=%errorlevel%"
popd
exit /b %result%
