@echo off
setlocal
pushd "%~dp0" || exit /b 1
if not exist "node_modules\typescript\package.json" (
  echo Please install Node.js 24 and run npm ci in this folder first.
  pause
  popd
  exit /b 1
)
node launch.mjs --offline
if errorlevel 1 pause
popd
