#!/bin/sh
# Double-click to start the app. Close the window to stop it.
cd "$(dirname "$0")" || exit 1
[ -d node_modules ] || npm install || exit 1
npm start
