#!/bin/sh
# Makes .env with fresh random secrets for this computer. It never replaces one that's already there.
cd "$(dirname "$0")" || exit 1
[ -e .env ] && { echo ".env is already there, so nothing changed."; exit 0; }
r() { openssl rand -hex 32; }
(umask 077; printf 'DB_OWNER_PASSWORD=%s\nDB_API_PASSWORD=%s\nAUTH_SECRET=%s\n' "$(r)" "$(r)" "$(r)" > .env)
echo "Made .env. Now run: docker compose up --build"
