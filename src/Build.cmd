@echo off
rem Builds output\MealQuality.esm and "output\MealQuality - Main.ba2".
rem Needs Node.js, the game and the Creation Kit (compiler and Archive2).
setlocal
set GAME=C:\Program Files (x86)\Steam\steamapps\common\Starfield
set ARCHIVE2=%GAME%\Tools\Archive2\Archive2.exe
set COMPILER=%GAME%\Tools\Papyrus Compiler\PapyrusCompiler.exe
set RESOURCES=%GAME%\Tools\ContentResources.zip
rem Base game script sources: shared with the Fast Travel Restrictions project if it
rem is next to this one; otherwise unzipped from the Creation Kit on the first run.
set BASE=%~dp0..\..\SF-FastTravelRestrictions\src\Base
if not exist "%BASE%\Starfield_Papyrus_Flags.flg" set BASE=%~dp0Base
set OUT=%~dp0..\output

if not exist "%BASE%\Starfield_Papyrus_Flags.flg" (
  echo Unzipping the base game script sources from the Creation Kit...
  powershell -NoProfile -Command "Add-Type -AssemblyName System.IO.Compression.FileSystem; $z=[IO.Compression.ZipFile]::OpenRead($env:RESOURCES); New-Item -ItemType Directory -Force $env:BASE | Out-Null; foreach($e in $z.Entries){ if($e.FullName -like 'Scripts/Source/*' -and $e.Name){ [IO.Compression.ZipFileExtensions]::ExtractToFile($e, (Join-Path $env:BASE $e.Name), $true) } }; $z.Dispose()"
)
if not exist "%BASE%\Starfield_Papyrus_Flags.flg" (
  echo ERROR: could not unzip the script sources. Is the Creation Kit installed?
  exit /b 1
)
if exist "%OUT%\staging" rmdir /s /q "%OUT%\staging"
mkdir "%OUT%\staging\Scripts"
cd /d "%~dp0"
for %%F in (MealQualityQuest MealQualityConsume MealQualityTimer) do (
  "%COMPILER%" "%%F.psc" -i="%~dp0.;%BASE%" -f="%BASE%\Starfield_Papyrus_Flags.flg" -o="%OUT%\staging\Scripts"
  if not exist "%OUT%\staging\Scripts\%%F.pex" exit /b 1
)
node "%~dp0build.js" "%GAME%\Data" "%OUT%" || exit /b 1
rem Uncompressed: the game cannot read some string tables from compressed entries.
"%ARCHIVE2%" "%OUT%\staging" -create="%OUT%\MealQuality - Main.ba2" -root="%OUT%\staging" -compression=None -quiet || exit /b 1
rmdir /s /q "%OUT%\staging"
echo Done.
