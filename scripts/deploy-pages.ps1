$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$repo = 'mhf2059-cell/my-bakery'
$base = '/my-bakery/'

Set-Location $root
$env:VITE_BASE = $base
& npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }

$tmp = Join-Path $env:TEMP 'my-bakery-gh-pages'
if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
New-Item -ItemType Directory -Path $tmp | Out-Null
Copy-Item (Join-Path $root 'dist\*') $tmp -Recurse -Force

Set-Location $tmp
git init -b gh-pages -q
git add -A
git -c user.name='My Bakery' -c user.email='my-bakery@users.noreply.github.com' commit -q -m "Deploy $(Get-Date -Format 'yyyy-MM-dd HH:mm')"
git remote add origin "https://github.com/$repo.git"
git -c credential.helper='!gh auth git-credential' push -f origin gh-pages

Write-Output "Published: https://$($repo.Split('/')[0]).github.io/my-bakery/"
