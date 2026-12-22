# GOD'S FAM — paquete para instalar en otro PC CON las Biblias ya incluidas. Solo para uso propio:
# el ZIP lleva Biblias con copyright, así que se genera FUERA del repositorio y NUNCA se sube a GitHub.
#   powershell -ExecutionPolicy Bypass -File scripts\paquete-iglesia.ps1 -Biblias "C:\ruta\Biblias GOD'S FAM" -Destino "C:\ruta\fuera-del-repo"
param(
  [Parameter(Mandatory = $true)][string]$Biblias,
  [Parameter(Mandatory = $true)][string]$Destino
)
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
if ([IO.Path]::GetFullPath($Destino).StartsWith([IO.Path]::GetFullPath($repo))) { throw 'El destino debe estar FUERA del repositorio (es público).' }
$version = (Get-Content (Join-Path $repo 'package.json') -Raw | ConvertFrom-Json).version
$setup = Join-Path $repo "release\$version\GodsFam-Setup-$version-x64.exe"
if (-not (Test-Path $setup)) { throw "Falta el instalador $setup (npx electron-builder --win --x64)." }
$gfb = @(Get-ChildItem -Path $Biblias -Filter *.gfb)
if (-not $gfb.Count) { throw "No hay Biblias .gfb en $Biblias" }

$name = "GODS-FAM-$version-instalar"
$tmp = Join-Path $Destino $name
if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
New-Item -ItemType Directory -Force (Join-Path $tmp 'Biblias') | Out-Null
Copy-Item $setup $tmp
$gfb | Copy-Item -Destination (Join-Path $tmp 'Biblias')

# INSTALAR.cmd: deja las Biblias donde GOD'S FAM las instala solo al abrir (%APPDATA%\GodsFam\bibles) y abre el instalador.
$cmd = @"
@echo off
chcp 65001 >nul
title Instalar GOD'S FAM $version
echo.
echo   GOD'S FAM $version - instalacion
echo   ---------------------------------
echo   1. Se copian las Biblias a la carpeta de datos de GOD'S FAM.
echo   2. Se abre el instalador.
echo.
if not exist "%APPDATA%\GodsFam\bibles" mkdir "%APPDATA%\GodsFam\bibles"
for %%F in ("%~dp0Biblias\*.gfb") do (
  if exist "%APPDATA%\GodsFam\bibles\instaladas\%%~nxF" (
    echo   Ya estaba instalada: %%~nF
  ) else (
    copy /Y "%%F" "%APPDATA%\GodsFam\bibles\" >nul && echo   Biblia preparada: %%~nF
  )
)
echo.
echo   Abriendo el instalador...
start "" "%~dp0GodsFam-Setup-$version-x64.exe"
"@
[IO.File]::WriteAllText((Join-Path $tmp 'INSTALAR.cmd'), $cmd.Replace("`n", "`r`n"), (New-Object Text.UTF8Encoding $false))

$leeme = @"
GOD'S FAM $version — instalar en otro ordenador (Windows 10/11 de 64 bits)

1. Descomprime este ZIP (clic derecho > Extraer todo).
2. Doble clic en INSTALAR.cmd.
   - Prepara las $($gfb.Count) Biblias: $(($gfb | ForEach-Object { $_.BaseName }) -join ', ').
   - Abre el instalador de GOD'S FAM. Si Windows muestra «Windows protegió su PC», pulsa
     «Más información» y luego «Ejecutar de todos modos» (el programa aún no tiene certificado de pago).
3. Al abrir GOD'S FAM por primera vez, las Biblias se instalan solas (tarda unos segundos).

Actualizaciones: GOD'S FAM busca versiones nuevas solo (Ajustes > Actualizaciones). Cada versión nueva se instala
encima conservando canciones, servicios, Biblias, fondos y ajustes, que se guardan aparte en %APPDATA%\GodsFam.
Al desinstalar, el programa pregunta si quieres borrar también tus datos (por defecto, no).

Este paquete contiene Biblias con derechos de autor: es solo para uso de la iglesia. No lo publiques en Internet.
"@
[IO.File]::WriteAllText((Join-Path $tmp 'LEEME.txt'), $leeme.Replace("`n", "`r`n"), (New-Object Text.UTF8Encoding $true))

$zip = Join-Path $Destino "$name.zip"
if (Test-Path $zip) { Remove-Item -Force $zip }
Compress-Archive -Path (Join-Path $tmp '*') -DestinationPath $zip -CompressionLevel Optimal
Remove-Item -Recurse -Force $tmp
"Listo: $zip ($([math]::Round((Get-Item $zip).Length / 1MB)) MB)"
