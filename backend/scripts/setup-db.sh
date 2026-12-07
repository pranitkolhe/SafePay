#!/bin/bash
# SafePay — start Postgres 18 (Homebrew) and create the safepay database.
# Run on the Mac from the backend/ folder.
set -e
brew services start postgresql@18 || brew services restart postgresql@18
sleep 2
createdb safepay 2>/dev/null || echo "Database 'safepay' already exists."
psql -d safepay -c "SELECT 1;" && echo "Postgres ready: safepay"
