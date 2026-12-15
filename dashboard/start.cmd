@echo off
setlocal
cd /d "%~dp0"
if not exist "node_modules\.bin\esbuild.cmd" (
  call npm ci --no-audit --no-fund
  if errorlevel 1 goto failed
)
call npm run build
if errorlevel 1 goto failed
cd ..
python -B -m dashboard --open
if not errorlevel 1 exit /b
:failed
echo Please check Python, NumPy and Node.js. See dashboard/README.md.
pause
exit /b 1
