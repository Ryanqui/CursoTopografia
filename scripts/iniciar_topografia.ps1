Set-Location $PSScriptRoot
if (Get-Command node -ErrorAction SilentlyContinue) {
  node .\server.mjs
} elseif (Get-Command python -ErrorAction SilentlyContinue) {
  Set-Location .\dist
  python -m http.server 8080
} else {
  Write-Host "Instale Node.js o Python 3 para iniciar el servidor local."
  Read-Host "Presione Enter para salir"
}
