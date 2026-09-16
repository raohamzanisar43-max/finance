@echo off
title Clone Finance Repository
echo =======================================================
echo   Cloning: https://github.com/raohamzanisar43-max/finance
echo =======================================================
echo.
cd /d "%USERPROFILE%\Downloads"
if exist "%USERPROFILE%\Downloads\finance-repo" (
    echo Folder %USERPROFILE%\Downloads\finance-repo already exists.
    echo Removing old folder...
    rmdir /s /q "%USERPROFILE%\Downloads\finance-repo"
)
"C:\Program Files\Git\cmd\git.exe" clone https://github.com/raohamzanisar43-max/finance.git finance-repo
echo.
if %errorlevel% equ 0 (
    echo =======================================================
    echo   SUCCESS! Cloned into:
    echo   %USERPROFILE%\Downloads\finance-repo
    echo =======================================================
) else (
    echo =======================================================
    echo   Clone failed or needs browser sign-in.
    echo =======================================================
)
echo.
pause
