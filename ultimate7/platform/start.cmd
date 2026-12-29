@echo off
cd /d "%~dp0.."
node server/cli.mjs serve data/workspace.sqlite 8787
