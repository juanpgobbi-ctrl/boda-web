# Publish: double-click publicar-web.cmd to send the changes in this folder to GitHub.
# The GitHub Pages preview (https://juanpgobbi-ctrl.github.io/boda-web/) updates a couple of minutes later.
# Safety: shows what will be published, asks before going on, and pushes only if the tests and the build pass.
# Secrets and guest data stay out because .gitignore excludes them.
$ErrorActionPreference = 'Continue'  # native git writes notes to stderr; exit codes decide
$repo = Split-Path -Parent $PSScriptRoot
Set-Location $repo
$previewUrl = 'https://juanpgobbi-ctrl.github.io/boda-web/es/'

function Stop-WithMessage([string]$msg) {
  Write-Host ''
  Write-Host $msg -ForegroundColor Red
  Write-Host 'Nothing was published.'
  exit 1
}

$changes = git status --porcelain
$ahead = git rev-list --count '@{u}..HEAD' 2>$null
if (-not $changes -and (-not $ahead -or $ahead -eq '0')) {
  Write-Host 'No changes to publish: GitHub already has everything.' -ForegroundColor Green
  exit 0
}

if ($changes) {
  Write-Host 'Changes that will be published:' -ForegroundColor Cyan
  $changes | ForEach-Object { Write-Host "  $_" }
  Write-Host ''
  $answer = Read-Host 'Publish these changes? (s/n)'
  if ($answer -notmatch '^(s|si|y|yes)$') { Write-Host 'Cancelled. Nothing was published.'; exit 0 }
}

$npm = (Get-Command npm.cmd -ErrorAction SilentlyContinue).Source
if (-not $npm) { Stop-WithMessage 'npm was not found on this computer.' }

Write-Host ''
Write-Host 'Checking (tests)...' -ForegroundColor Cyan
& $npm test --silent
if ($LASTEXITCODE -ne 0) { Stop-WithMessage 'A test failed (see above).' }

Write-Host 'Checking (build)...' -ForegroundColor Cyan
& $npm run build --silent *> $null
if ($LASTEXITCODE -ne 0) { Stop-WithMessage 'The site does not build. Run "npm run build" to see why.' }

if ($changes) {
  $files = ($changes | ForEach-Object { $_.Substring(3) }) -join ', '
  git add -A
  git commit -q -m "publicar: cambios del $(Get-Date -Format 'dd.MM.yyyy HH:mm')" -m "Publicado con publicar-web.cmd: $files"
  if ($LASTEXITCODE -ne 0) { Stop-WithMessage 'Could not save the changes in git.' }
}

Write-Host 'Sending to GitHub...' -ForegroundColor Cyan
$env:GIT_TERMINAL_PROMPT = '0'
git push -q
if ($LASTEXITCODE -ne 0) { Stop-WithMessage 'Could not send to GitHub (internet or login). The changes are saved here; try again later.' }

Write-Host ''
Write-Host "Published ($(git rev-parse --short HEAD)). The preview updates in about 2 minutes:" -ForegroundColor Green
Write-Host "  $previewUrl"
