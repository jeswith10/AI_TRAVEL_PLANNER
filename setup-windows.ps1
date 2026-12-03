# Run from the project root in PowerShell
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "Node.js 20+ is required. Install it from https://nodejs.org/" -ForegroundColor Red
  exit 1
}
if (-not (Test-Path ".env")) { Copy-Item ".env.example" ".env"; Write-Host "Created .env. Add your keys before running." -ForegroundColor Yellow }
npm install
Write-Host "Setup complete. Run: npm run dev" -ForegroundColor Green
