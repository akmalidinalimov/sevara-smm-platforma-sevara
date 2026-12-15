@echo off
chcp 65001 >nul
set "SRC=%~dp0yoqish.bat"
set "DST=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\Sevara-Platforma.cmd"
(echo @echo off& echo start "Sevara platformasi" /min cmd /c ""%SRC%" auto")> "%DST%"
echo Tayyor: kompyuter yonganda platforma o'zi ishga tushadi.
echo O'chirish uchun shu fayl o'chiriladi: %DST%
pause
