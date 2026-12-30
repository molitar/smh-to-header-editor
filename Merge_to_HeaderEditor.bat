@echo off
rem Merges the newest Imagus SMH list with the previous Header Editor file.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Open SMH_to_HeaderEditor.html instead and pick the two files.
  pause
  exit /b 1
)
node "%~dp0merge_to_headereditor.js"
echo.
pause
