# Abre GOD'S FAM desde la carpeta del proyecto, siempre con la última versión subida a GitHub.
#  1. Si hay Internet y no hay cambios locales sin guardar, trae lo último de GitHub (git pull).
#  2. Si cambiaron las dependencias, las instala.  3. Si cambió el código, recompila.  4. Abre la app.
# Sin Internet abre la última versión que ya haya en el ordenador. Los datos (%APPDATA%\GodsFam) no se tocan nunca.
$ErrorActionPreference = 'Continue'
$repo = Split-Path -Parent $PSScriptRoot
Set-Location $repo
$Host.UI.RawUI.WindowTitle = "GOD'S FAM - preparando"

foreach ($p in @("$env:USERPROFILE\tools\mingit\cmd", "$env:USERPROFILE\tools\node-v22.23.5-win-x64")) {
  if ((Test-Path $p) -and ($env:Path -notlike "*$p*")) { $env:Path = "$p;$env:Path" }
}

function Say($m) { Write-Host "  $m" }
Write-Host "`n  GOD'S FAM`n  One family. One purpose. One worship.`n"

# 1. Actualizar desde GitHub
if (Get-Command git -ErrorAction SilentlyContinue) {
  # archivos que genera la propia compilación (no son cambios del usuario): se dejan como en GitHub antes de actualizar
  foreach ($gen in @('resources/sion/LEEME.txt')) {
    if (git status --porcelain -- $gen) { git checkout -q -- $gen 2>$null }
  }
  $dirty = git status --porcelain --untracked-files=no
  if ($dirty) {
    Say 'Hay cambios locales sin subir: se abre la versión de esta carpeta sin actualizar.'
  } else {
    Say 'Buscando la última versión...'
    git -c http.lowSpeedLimit=1000 -c http.lowSpeedTime=15 pull --ff-only -q 2>$null
    if ($LASTEXITCODE -eq 0) { Say "Versión al día ($(git rev-parse --short HEAD))." } else { Say 'Sin conexión o sin cambios: se abre la versión que ya tienes.' }
  }
}

# 2. Dependencias (solo si cambió package-lock.json)
$lockHash = (Get-FileHash package-lock.json).Hash
$lockMark = 'node_modules\.gf-lock'
if (-not (Test-Path 'node_modules\electron\dist\electron.exe') -or -not (Test-Path $lockMark) -or (Get-Content $lockMark) -ne $lockHash) {
  Say 'Instalando componentes (solo la primera vez o tras una actualización)...'
  npm install --no-audit --no-fund
  if ($LASTEXITCODE -eq 0) { Set-Content $lockMark $lockHash }
}

# 2b. Modelo de voz del asistente SION (solo si falta; ~40 MB, se descarga una vez y se comprueba su huella)
if ((Test-Path 'scripts\sion-modelo.mjs') -and -not (Test-Path 'resources\sion\modelo-es.tar.gz')) {
  Say 'Descargando el modelo de voz del asistente (solo la primera vez)...'
  node scripts/sion-modelo.mjs
  if ($LASTEXITCODE -ne 0) { Say 'Sin conexión: el asistente de voz no estará disponible hasta la próxima vez.' }
}

# 3. Compilar (solo si cambió el código)
$rev = if (Get-Command git -ErrorAction SilentlyContinue) { git rev-parse HEAD } else { 'sin-git' }
$buildMark = 'out\.gf-build'
if (-not (Test-Path 'out\main\index.js') -or -not (Test-Path $buildMark) -or (Get-Content $buildMark) -ne $rev -or (git status --porcelain)) {
  Say 'Preparando la nueva versión (unos segundos)...'
  npm run build | Out-Null
  if ($LASTEXITCODE -eq 0) { Set-Content $buildMark $rev } else { Say 'No se pudo compilar; se intenta abrir la versión anterior.' }
}

# 4. Abrir
Say 'Abriendo...'
Start-Process -FilePath "$repo\node_modules\electron\dist\electron.exe" -ArgumentList '.' -WorkingDirectory $repo
