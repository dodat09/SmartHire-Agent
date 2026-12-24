@echo off
title SmartHire Backend - FastAPI
cd /d "%~dp0"
echo ===================================================
echo   KHOI DONG BACKEND SMARTHIRE HANOI (FASTAPI)
echo   Dia chi API:  http://127.0.0.1:8000
echo   Swagger Docs: http://127.0.0.1:8000/docs
echo ===================================================
call "%~dp0.venv\Scripts\activate.bat"
python -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
pause
