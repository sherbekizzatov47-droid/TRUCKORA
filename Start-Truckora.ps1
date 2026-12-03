$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
& node.exe scripts/start.mjs --open
exit $LASTEXITCODE
