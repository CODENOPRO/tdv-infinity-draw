@echo off
chcp 65001 >nul
title QT Overlay - Cap nhat tu GitHub (Khong mat du lieu ve)
cd /d "%~dp0"

echo ========================================================
echo   QT OVERLAY - CAP NHAT TRUC TIEP TU GITHUB
echo   (Giu nguyen ID Extension va toan bo du lieu hinh ve)
echo ========================================================
echo.

where git >nul 2>nul
if %ERRORLEVEL% EQU 0 (
  if exist ".git" (
    echo [1/2] Phat hien Git repository - dang chay git pull...
    git pull --ff-only
    if %ERRORLEVEL% EQU 0 (
      echo.
      echo [HOAN TAT] Da cap nhat code moi nhat tu Git!
      echo Buoc cuoi: Vao edge://extensions bam nut Reload ^(vong tron^) o QT Overlay, roi F5 tab TradingView.
      echo.
      pause
      exit /b 0
    )
    echo [!] git pull khong thanh cong, chuyen sang tai goi ZIP tu GitHub...
  )
)

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ErrorActionPreference = 'Stop';" ^
  "$dir = (Get-Location).Path;" ^
  "$cfgPath = Join-Path $dir 'update_config.json';" ^
  "$cfg = if (Test-Path $cfgPath) { Get-Content $cfgPath -Raw -Encoding UTF8 | ConvertFrom-Json } else { [pscustomobject]@{ githubRepo='CODENOPRO/tdv-infinity-draw'; branch='main'; subPath='' } };" ^
  "$raw = if ([string]::IsNullOrWhiteSpace($cfg.githubRepo)) { 'CODENOPRO/tdv-infinity-draw' } else { [string]$cfg.githubRepo };" ^
  "$branch = if ([string]::IsNullOrWhiteSpace($cfg.branch)) { 'main' } else { [string]$cfg.branch };" ^
  "$subPath = if ($null -eq $cfg.subPath) { '' } else { ([string]$cfg.subPath).Trim('/') };" ^
  "if ($raw -match 'github\.com/([^/]+)/([^/#?\s]+)') { $owner = $Matches[1]; $repo = $Matches[2] -replace '\.git$',''; } else { $parts = $raw.Trim('/').Split('/'); $owner = $parts[0]; $repo = $parts[1] -replace '\.git$',''; }" ^
  "$zipUrl = if (![string]::IsNullOrWhiteSpace($cfg.downloadZipUrl)) { [string]$cfg.downloadZipUrl } else { \"https://github.com/$owner/$repo/archive/refs/heads/$branch.zip\" };" ^
  "Write-Host \"[1/3] Dang tai ban moi nhat tu $owner/$repo ($branch)...\" -ForegroundColor Cyan;" ^
  "$tmpZip = Join-Path $env:TEMP ('qt_overlay_upd_' + [guid]::NewGuid().ToString('N') + '.zip');" ^
  "$tmpExt = Join-Path $env:TEMP ('qt_overlay_ext_' + [guid]::NewGuid().ToString('N'));" ^
  "try {" ^
  "  Invoke-WebRequest -Uri $zipUrl -OutFile $tmpZip -UseBasicParsing;" ^
  "  Write-Host '[2/3] Dang giai nen va cap nhat file tai cho...' -ForegroundColor Cyan;" ^
  "  Expand-Archive -Path $tmpZip -DestinationPath $tmpExt -Force;" ^
  "  $rootFolder = Get-ChildItem -Path $tmpExt -Directory | Select-Object -First 1;" ^
  "  if ($null -eq $rootFolder) { throw 'Goi ZIP khong hop le.' }" ^
  "  $srcDir = if ($subPath -ne '') { Join-Path $rootFolder.FullName $subPath } else { $rootFolder.FullName };" ^
  "  if (!(Test-Path (Join-Path $srcDir 'manifest.json'))) {" ^
  "    $found = Get-ChildItem -Path $rootFolder.FullName -Filter 'manifest.json' -Recurse | Select-Object -First 1;" ^
  "    if ($null -ne $found) { $srcDir = $found.Directory.FullName } else { throw 'Khong tim thay manifest.json trong repo GitHub!' }" ^
  "  }" ^
  "  Get-ChildItem -Path $srcDir -Force | Where-Object { $_.Name -notin @('.git', '_metadata') } | ForEach-Object {" ^
  "    Copy-Item -Path $_.FullName -Destination $dir -Recurse -Force;" ^
  "  };" ^
  "  $newManifest = Get-Content (Join-Path $dir 'manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json;" ^
  "  Write-Host '';" ^
  "  Write-Host (\"[3/3] CAP NHAT THANH CONG LEN PHIEN BAN v\" + $newManifest.version + '!') -ForegroundColor Green;" ^
  "  Write-Host '-> Vao edge://extensions (hoac chrome://extensions) bam nut Reload (vong tron), sau do F5 tab TradingView.' -ForegroundColor Yellow;" ^
  "} finally {" ^
  "  if (Test-Path $tmpZip) { Remove-Item $tmpZip -Force -ErrorAction SilentlyContinue }" ^
  "  if (Test-Path $tmpExt) { Remove-Item $tmpExt -Recurse -Force -ErrorAction SilentlyContinue }" ^
  "}"

echo.
pause
