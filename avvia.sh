#!/bin/sh
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Serve Node.js 22.13 o successivo: https://nodejs.org"
  exit 1
fi
exec node server.js "$@"
