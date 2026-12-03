$ErrorActionPreference = 'Stop'
$asset = Join-Path $PSScriptRoot 'frontend\public\truckora-highway.mp4'
$built = Join-Path $PSScriptRoot 'frontend\dist\truckora-highway.mp4'
function Test-Mp4([string]$path) {
  if (-not (Test-Path $path -PathType Leaf)) { return $false }
  $stream = [IO.File]::OpenRead($path)
  try {
    $bytes = New-Object byte[] 12
    if ($stream.Length -lt 100000 -or $stream.Read($bytes, 0, 12) -ne 12) { return $false }
    return [Text.Encoding]::ASCII.GetString($bytes, 4, 4) -eq 'ftyp'
  } finally { $stream.Dispose() }
}
if (Test-Mp4 $asset) { Write-Output 'Truckora video is ready.'; exit 0 }
if (Test-Mp4 $built) { Copy-Item $built $asset -Force; exit 0 }
throw 'Restore the bundled truckora-highway.mp4 from the release ZIP.'
