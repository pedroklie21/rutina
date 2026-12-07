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
  pause
  exit /b 1
)
echo Usando Blender: %BLENDER%
echo Trabajando... no cierres esta ventana. Tarda menos de un minuto.
"%BLENDER%" -b -P "%AQUI%press_banca.py" -- still 0 32 prueba_press_banca.png "%CARPETA%" > "%AQUI%salida_prueba.txt" 2>&1
echo.
echo Listo. Avisale a Claude en el chat.
pause
