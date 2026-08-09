#!/bin/zsh

set -u
unsetopt BG_NICE

GAME_DIRECTORY="${0:A:h}"
GAME_PORT="4177"
GAME_URL="http://127.0.0.1:${GAME_PORT}/"

if /usr/bin/curl --silent --fail "${GAME_URL}" 2>/dev/null | /usr/bin/grep --quiet "The Shattered Compass"; then
  /usr/bin/open "${GAME_URL}"
  exit 0
fi

cd "${GAME_DIRECTORY}" || exit 1
python3 -m http.server "${GAME_PORT}" --bind 127.0.0.1 >/tmp/shattered-compass-server.log 2>&1 &
GAME_SERVER_PID=$!

sleep 1

if ! kill -0 "${GAME_SERVER_PID}" >/dev/null 2>&1; then
  echo "The local game server could not start. See /tmp/shattered-compass-server.log"
  read -r "?Press Return to close."
  exit 1
fi

/usr/bin/open "${GAME_URL}"
wait "${GAME_SERVER_PID}"
