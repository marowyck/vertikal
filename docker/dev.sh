#!/bin/sh
# Runs a command in the dev image with the working tree mounted.
MSYS_NO_PATHCONV=1 exec docker run --rm --init -v "$(pwd -W 2>/dev/null || pwd):/w" -v /w/node_modules -w /w vertikal-dev sh -c "ln -sfn /app/node_modules/* /app/node_modules/.bin node_modules/ 2>/dev/null; $*"
