@echo off
cd /d "%~dp0"
if not exist node_modules\.listo (
  call npm install || goto error
  echo ok> node_modules\.listo
)
call npm start || goto error
exit /b
:error
echo Algo fallo. Comprueba que Node.js este instalado.
pause
