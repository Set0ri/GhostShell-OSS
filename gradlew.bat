@echo off
pushd "%~dp0apps\android\runtime" || exit /b 1
call gradlew.bat %*
set "result=%errorlevel%"
popd
exit /b %result%
