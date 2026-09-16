@echo off
title Push to GitHub
echo =========================================
echo   Pushing code to GitHub repository
echo =========================================
echo.
"C:\Users\Rao Hamza Nisar\AppData\Local\Programs\Git\cmd\git.exe" push -u origin main
if %errorlevel% neq 0 (
    echo.
    echo Standard push failed. Retrying with --force to sync branch...
    "C:\Users\Rao Hamza Nisar\AppData\Local\Programs\Git\cmd\git.exe" push -u origin main --force
)
echo.
pause
