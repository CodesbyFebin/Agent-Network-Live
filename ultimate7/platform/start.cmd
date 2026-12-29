@echo off
cd /d "%~dp0\.."
if not defined ANL_DB set "ANL_DB=data\workspace.sqlite"
if not defined ANL_PORT set "ANL_PORT=8787"
if not defined ANL_RUST_BIN set "ANL_RUST_BIN=rust\target\debug\anl-gateway.exe"
if not exist "%ANL_RUST_BIN%" cargo build --manifest-path rust/Cargo.toml --bin anl-gateway
if errorlevel 1 exit /b %errorlevel%
"%ANL_RUST_BIN%" serve "%ANL_DB%" "%ANL_PORT%"
