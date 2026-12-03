$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (Test-Path .env) { & node.exe --env-file=.env backend/server.bundle.mjs } else { & node.exe backend/server.bundle.mjs }
exit $LASTEXITCODE
