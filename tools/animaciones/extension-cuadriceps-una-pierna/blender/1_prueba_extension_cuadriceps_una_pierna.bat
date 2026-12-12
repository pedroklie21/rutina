@echo off
chcp 65001 >nul
setlocal
set "AQUI=%~dp0"
set "CARPETA=%AQUI:~0,-1%"
set "BLENDER="
for /d %%D in ("%ProgramFiles%\Blender Foundation\Blender*") do if exist "%%D\blender.exe" set "BLENDER=%%D\blender.exe"
if not defined BLENDER for /f "delims=" %%B in ('where blender 2^>nul') do set "BLENDER=%%B"
if not defined BLENDER (
  echo No encontre Blender. Avisale a Claude donde lo instalaste.
  if not "%~1"=="lote" pause
  exit /b 1
)
echo Usando Blender: %BLENDER%
echo Trabajando en %~nx0 ... no cierres esta ventana. Tarda menos de un minuto.
rem Prioridad baja de Windows: lo que estes usando tiene preferencia y Blender usa lo que sobra.
start "" /low /b /wait "%BLENDER%" -b -P "%AQUI%extension_cuadriceps_una_pierna.py" -- still 0.5 32 prueba_extension_cuadriceps_una_pierna.png "%CARPETA%" > "%AQUI%salida_prueba.txt" 2>&1
echo.
echo Listo.
if not "%~1"=="lote" pause
