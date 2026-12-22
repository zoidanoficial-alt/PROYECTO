@echo off
rem Windows: doble clic para abrir.
chcp 65001 >nul
cd /d "%~dp0"
if exist .venv\Scripts\python.exe goto instalar
py -3 -m venv .venv 2>nul || python -m venv .venv
if exist .venv\Scripts\python.exe goto instalar
echo Necesitas Python 3.10 o mas nuevo: https://www.python.org/downloads/
echo Al instalarlo marca "Add Python to PATH".
pause
exit /b 1
:instalar
echo Preparando (la primera vez tarda unos minutos)...
.venv\Scripts\python.exe -m pip install -q --disable-pip-version-check -U -r requirements.txt
if errorlevel 1 echo No pude actualizar; intento abrir con lo que ya esta instalado.
.venv\Scripts\python.exe app.py %*
pause
