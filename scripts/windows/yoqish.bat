@echo off
chcp 65001 >nul
title Sevara platformasi (yopmang)
cd /d "%~dp0..\.."
if "%PORT%"=="" set PORT=3100
netstat -ano | findstr ":%PORT% " | findstr LISTENING >nul && (echo Platforma allaqachon yoqiq. & start "" "http://localhost:%PORT%/" & timeout /t 3 >nul & exit /b)
if not exist ".next\BUILD_ID" (echo Birinchi marta yig'ilmoqda... & call npm run build)
echo Sevara platformasi ishga tushmoqda... Bu oynani YOPMANG.
if /i not "%~1"=="auto" start "" /b cmd /c "timeout /t 15 >nul & start "" http://localhost:%PORT%/"
call npx next start -p %PORT%
