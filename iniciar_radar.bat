@echo off
rem Radar: doble clic para abrir la app. La primera vez instala todo (tarda unos minutos).
chcp 65001 >nul
cd /d "%~dp0"
title Radar

where python >nul 2>nul
if errorlevel 1 (
  echo No encontre Python. Instala Python 3.11 o mas nuevo desde https://www.python.org/downloads/
  echo y en el instalador marca la casilla "Add python.exe to PATH". Luego vuelve a abrir este archivo.
  pause
  exit /b 1
)

if exist ".venv\Scripts\python.exe" goto llave
echo Preparando el Radar por primera vez. Esto tarda unos minutos...
python -m venv .venv
if errorlevel 1 goto fallo
".venv\Scripts\python.exe" -m pip install --upgrade pip
".venv\Scripts\python.exe" -m pip install -r requirements.txt
if errorlevel 1 goto fallo
rem Navegador para leer Threads sin cuenta
".venv\Scripts\python.exe" -m playwright install chromium

:llave
if defined YOUTUBE_API_KEY goto arrancar
echo.
echo Opcional: si tienes una llave de la API de YouTube, pegala aqui y presiona Enter.
echo Se guarda solo en tu usuario de Windows. Si no tienes, presiona Enter:
echo YouTube se leera por la via web, que es mas lenta.
set "LLAVE="
set /p "LLAVE=Llave de YouTube: "
if not defined LLAVE goto arrancar
setx YOUTUBE_API_KEY "%LLAVE%" >nul
set "YOUTUBE_API_KEY=%LLAVE%"
set "LLAVE="

:arrancar
echo.
echo Abriendo el Radar en tu navegador. Deja esta ventana abierta mientras lo usas.
".venv\Scripts\python.exe" -m radar app
pause
exit /b 0

:fallo
echo.
echo Algo fallo al instalar. Revisa los mensajes de arriba (conexion a internet, version de Python).
pause
exit /b 1
