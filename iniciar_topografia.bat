@echo off
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel%==0 (
  node server.mjs
  goto :eof
)
where python >nul 2>nul
if %errorlevel%==0 (
  cd dist
  python -m http.server 8080
  goto :eof
)
echo Instale Node.js o Python 3 para iniciar el servidor local.
pause
