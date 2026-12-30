@echo off
setlocal
cd /d "%~dp0"
for %%F in (
  "node_modules\qrcode-generator\dist\qrcode.mjs"
  "node_modules\three\build\three.module.min.js"
  "node_modules\three\build\three.core.min.js"
  "node_modules\three\examples\jsm\environments\RoomEnvironment.js"
  "node_modules\three\examples\jsm\utils\BufferGeometryUtils.js"
  "node_modules\@mediapipe\tasks-vision\vision_bundle.mjs"
  "node_modules\@mediapipe\tasks-vision\wasm\vision_wasm_module_internal.js"
  "node_modules\@mediapipe\tasks-vision\wasm\vision_wasm_module_internal.wasm"
) do if not exist %%F goto portable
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
