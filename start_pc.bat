@echo off
chcp 65001 >nul
rem Free IPTV Player - PC (Python). Needs Python 3 and VLC 64-bit.
cd /d "%~dp0"
python -m pip install -q -r requirements_pc.txt
python run_pc.py
if errorlevel 1 pause
