@echo off
title Escritorio 3D
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js nao encontrado. Instale em https://nodejs.org e tente de novo. & pause & exit /b)
echo Iniciando o Escritorio 3D...
echo Deixe esta janela aberta enquanto estiver usando. Feche-a para encerrar.
start "" cmd /c "timeout /t 1 >nul & start "" http://localhost:8080/escritorio3d/"
node .claude\static-server.js
