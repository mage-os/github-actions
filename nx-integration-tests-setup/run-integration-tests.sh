#!/usr/bin/env bash
set -eu

# Nx runs this in the php-fpm container from dev/tests/integration.
module=$1
output=../../../phpunit-output
report="$output/teamcity/$module"
mkdir -p "$output/teamcity"
# Keep the module visible even if the bootstrap fails before PHPUnit opens the log.
: > "$report.log"

status=0
../../../vendor/bin/phpunit --configuration phpunit.xml.dist \
    --testsuite 'Magento Integration Tests Real Suite' \
    --filter="/Magento/$module/|Magento\\\\$module" \
    --log-junit="$output/junit/$module.xml" \
    --log-teamcity="$report.log" || status=$?

# TeamCity can omit errors in data providers and tearDownAfterClass().
printf '%s\n' "$status" > "$report.exit"
exit "$status"
