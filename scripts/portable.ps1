# Packs the built Windows program as a portable zip and prints its path.
# Run `npm run tauri build` first.
$ErrorActionPreference = 'Stop'

$root = Split-Path $PSScriptRoot
$version = (Get-Content "$root/src-tauri/tauri.conf.json" -Raw | ConvertFrom-Json).version
$out = "$root/target/release/portable"
$folder = "$out/Kanata Studio"
$zip = "$out/Kanata.Studio_${version}_x64-portable.zip"

if (Test-Path $out) { Remove-Item $out -Recurse -Force }
New-Item $folder -ItemType Directory | Out-Null
Copy-Item "$root/target/release/kanata-studio.exe", "$PSScriptRoot/portable.txt" $folder
Compress-Archive $folder $zip
$zip
