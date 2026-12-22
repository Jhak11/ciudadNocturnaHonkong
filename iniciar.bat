@echo off
rem Arranca el proyecto: instala dependencias si faltan y abre el navegador (vite.config.js: open).
title Pacific Rim 3D
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
    echo No se encontro Node.js. Instalalo desde https://nodejs.org y vuelve a intentarlo.
    pause
    exit /b 1
)

if not exist "node_modules\.bin\vite.cmd" (
    echo Instalando dependencias, solo la primera vez...
    call npm install
    if errorlevel 1 (
        echo No se pudieron instalar las dependencias.
        pause
        exit /b 1
    )
)

echo Iniciando el servidor. Para detenerlo: Ctrl+C o cierra esta ventana.
call npm run dev
if errorlevel 1 pause
