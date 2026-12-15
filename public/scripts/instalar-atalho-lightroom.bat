@echo off
setlocal EnableExtensions EnableDelayedExpansion
chcp 65001 >nul

echo ============================================================
echo   OrganizaAry - Ativador de Atalho do Adobe Lightroom Classic
echo ============================================================
echo.

set "LR_PATH="

if exist "%ProgramFiles%\Adobe\Adobe Lightroom Classic\Lightroom.exe" set "LR_PATH=%ProgramFiles%\Adobe\Adobe Lightroom Classic\Lightroom.exe"
if not defined LR_PATH if exist "%ProgramFiles%\Adobe\Adobe Lightroom\Lightroom.exe" set "LR_PATH=%ProgramFiles%\Adobe\Adobe Lightroom\Lightroom.exe"
if not defined LR_PATH if defined ProgramFiles(x86) if exist "%ProgramFiles(x86)%\Adobe\Adobe Lightroom Classic\Lightroom.exe" set "LR_PATH=%ProgramFiles(x86)%\Adobe\Adobe Lightroom Classic\Lightroom.exe"

if defined LR_PATH goto :found_auto
goto :ask_path

:found_auto
echo [OK] Adobe Lightroom encontrado automaticamente em:
echo      "!LR_PATH!"
echo.
goto :register

:ask_path
echo Nao foi possivel localizar o Adobe Lightroom Classic automaticamente.
echo Informe o caminho completo do arquivo Lightroom.exe (ou pressione Enter para cancelar):
echo Exemplo: C:\Program Files\Adobe\Adobe Lightroom Classic\Lightroom.exe
echo.
set "LR_PATH="
set /p "LR_PATH=Caminho do Lightroom.exe: "

if not defined LR_PATH goto :cancelled

set "LR_PATH=!LR_PATH:"=!"

echo(!LR_PATH!| findstr /R "[&|<>^%%;]" >nul
if not errorlevel 1 goto :invalid_chars

if /i not "!LR_PATH:~-4!"==".exe" goto :invalid_ext
if exist "!LR_PATH!\NUL" goto :is_folder
if not exist "!LR_PATH!" goto :not_found
goto :register

:invalid_chars
echo.
echo [ERRO] O caminho informado contem caracteres nao permitidos.
echo.
set "LR_PATH="
goto :ask_path

:invalid_ext
echo.
echo [ERRO] Informe o caminho completo de um arquivo executavel (.exe), como Lightroom.exe.
echo.
set "LR_PATH="
goto :ask_path

:is_folder
echo.
echo [ERRO] Voce informou uma pasta. Informe o caminho completo ate o Lightroom.exe.
echo.
set "LR_PATH="
goto :ask_path

:not_found
echo.
echo [ERRO] Arquivo nao encontrado em: "!LR_PATH!"
echo Verifique o caminho e tente novamente.
echo.
set "LR_PATH="
goto :ask_path

:cancelled
echo.
echo Instalacao cancelada pelo usuario.
echo.
pause
exit /b 1

:register
echo Registrando o protocolo organizaary-lr no Windows (usuario atual)...

reg add "HKCU\Software\Classes\organizaary-lr" /ve /t REG_SZ /d "URL:OrganizaAry Lightroom Protocol" /f >nul
if errorlevel 1 goto :reg_error

reg add "HKCU\Software\Classes\organizaary-lr" /v "URL Protocol" /t REG_SZ /d "" /f >nul
if errorlevel 1 goto :reg_error

reg add "HKCU\Software\Classes\organizaary-lr\shell\open\command" /ve /t REG_SZ /d "\"!LR_PATH!\"" /f >nul
if errorlevel 1 goto :reg_error

echo.
echo ============================================================
echo   [SUCESSO] Atalho do Lightroom ativado com sucesso!
echo ============================================================
echo.
echo Protocolo registrado: organizaary-lr://open
echo Executavel vinculado: "!LR_PATH!"
echo.
echo Voce ja pode voltar ao OrganizaAry no navegador e clicar em
echo "Lightroom PC" para abrir o Adobe Lightroom Classic.
echo.
pause
exit /b 0

:reg_error
echo.
echo [ERRO] Nao foi possivel registrar as chaves em HKCU\Software\Classes\organizaary-lr.
echo Tente executar novamente ou verifique as permissoes da sua conta Windows.
echo.
pause
exit /b 1
