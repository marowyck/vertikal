#!/bin/sh
# Runs the suites side by side. Rendering goes last, alone, because it uses every core.
set -u
cd "$(dirname "$0")/.."
compose="docker compose -f compose.test.yml"
$compose build -q tests && $compose up -d --wait postgres redis minio || exit 1
logs=$(mktemp -d)
status=0
for suite in unit integration/api integration/accounts integration/files integration/panel integration/batches integration/operations integration/worker integration/management integration/sdk; do
  ( $compose run --rm -T tests npx vitest run "tests/$suite" > "$logs/$(basename "$suite")" 2>&1; echo $? > "$logs/$(basename "$suite").code" ) &
done
wait
$compose run --rm -T tests npx vitest run tests/render > "$logs/render" 2>&1; echo $? > "$logs/render.code"
for suite in unit api accounts files panel batches operations worker management sdk render; do
  cat "$logs/$suite"
  [ "$(cat "$logs/$suite.code")" = 0 ] || status=1
done
rm -r "$logs"
$compose down -v > /dev/null 2>&1
exit $status
