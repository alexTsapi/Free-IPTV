@echo off
chcp 65001 >nul
rem Theatro - PC (Python). Needs Python 3 and VLC 64-bit. For an installer use build_windows.bat
cd /d "%~dp0"
python -m pip install -q -r requirements_pc.txt
python run_pc.py
if errorlevel 1 pause
