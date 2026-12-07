@echo off
rem Radar: doble clic para abrir la app. La primera vez instala todo (tarda unos minutos).
rem Todo corre en esta computadora: la app solo escucha en 127.0.0.1, nadie de afuera puede entrar.
chcp 65001 >nul
cd /d "%~dp0"
title Radar

rem Preferimos el lanzador "py" (evita el Python falso de la Microsoft Store).
set "PY="
where py >nul 2>nul && set "PY=py -3"
if not defined PY (
  python --version >nul 2>nul && set "PY=python"
)
if not defined PY goto sin_python
%PY% -c "import sys; sys.exit(sys.version_info < (3, 11))" >nul 2>nul
if errorlevel 1 goto sin_python

if exist ".venv\Scripts\python.exe" goto llave
echo Preparando el Radar por primera vez. Esto tarda unos minutos...
%PY% -m venv .venv
if errorlevel 1 goto fallo
".venv\Scripts\python.exe" -m pip install --upgrade pip
".venv\Scripts\python.exe" -m pip install -r radar\requirements-app.txt
if errorlevel 1 goto fallo_limpio
rem Navegador para leer Threads sin cuenta
".venv\Scripts\python.exe" -m playwright install chromium
if errorlevel 1 goto fallo_limpio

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
echo Abriendo el Radar en tu navegador: http://127.0.0.1:8765/
echo Deja esta ventana abierta mientras lo usas. Para cerrarlo, cierra esta ventana.
".venv\Scripts\python.exe" -m radar app
pause
exit /b 0

:sin_python
echo No encontre Python 3.11 o mas nuevo.
echo Instalalo desde https://www.python.org/downloads/ y en el instalador marca la casilla
echo "Add python.exe to PATH". Luego vuelve a abrir este archivo.
pause
exit /b 1

:fallo_limpio
rem Borramos la instalacion a medias para que el siguiente intento empiece de cero.
rmdir /s /q .venv
:fallo
echo.
echo Algo fallo al instalar. Revisa los mensajes de arriba (conexion a internet, version de Python)
echo y vuelve a abrir este archivo.
pause
exit /b 1
