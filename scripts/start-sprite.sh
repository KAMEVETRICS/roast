#!/bin/sh
set -a
. /home/sprite/roast.env
set +a
exec node /home/sprite/roast/src/server.js
