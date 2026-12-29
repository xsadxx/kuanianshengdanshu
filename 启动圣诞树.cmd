@echo off
setlocal
cd /d "%~dp0"
if not exist "node_modules\three\build\three.module.min.js" goto portable
if not exist "node_modules\@mediapipe\tasks-vision\vision_bundle.mjs" goto portable
where.exe node.exe >nul 2>&1 || goto portable
node.exe serve.mjs --open
if not errorlevel 1 exit /b 0

:portable
if exist "outputs\Aurora-Christmas.html" (
  start "" "%~dp0outputs\Aurora-Christmas.html"
  exit /b
)
echo Cannot start the tree. Restore outputs\Aurora-Christmas.html or the local runtime.
pause
exit /b 1
