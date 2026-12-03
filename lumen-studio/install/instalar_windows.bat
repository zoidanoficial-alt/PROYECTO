@echo off
rem LUMEN STUDIO - instalador para Windows (Photoshop CC 2018 o posterior)
setlocal
set "SRC=%~dp0..\com.fotoneando.lumen"
set "DEST=%APPDATA%\Adobe\CEP\extensions\com.fotoneando.lumen"

echo === LUMEN STUDIO ===
echo Copiando el panel en:
echo   %DEST%
if not exist "%DEST%" mkdir "%DEST%"
xcopy "%SRC%" "%DEST%\" /e /i /q /y >nul
if errorlevel 1 goto :error

echo Activando extensiones sin firmar (PlayerDebugMode)...
for %%v in (8 9 10 11 12) do reg add "HKCU\Software\Adobe\CSXS.%%v" /v PlayerDebugMode /t REG_SZ /d 1 /f >nul

echo.
echo Listo. Reinicia Photoshop y abre: Ventana ^> Extensiones ^> LUMEN STUDIO
goto :fin

:error
echo.
echo [!] Hubo un error durante la instalacion.

:fin
pause
