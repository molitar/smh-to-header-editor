@echo off
rem Opens the merge window. Keep all program files together in this folder.
start "" powershell.exe -NoProfile -ExecutionPolicy Bypass -STA -WindowStyle Hidden -File "%~dp0merge_window.ps1"
