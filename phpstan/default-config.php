<?php

declare(strict_types=1);

if ($argc !== 4) {
    fwrite(STDERR, "Usage: php default-config.php <source> <magento> <tools>\n");
    exit(1);
}

// Escape PHPStan %parameter% placeholders.
function neonPath(string $path): string
{
    return "'" . str_replace(["'", '%'], ["''", '%%'], $path) . "'";
}

[, $source, $magento, $tools] = $argv;
$extension = neonPath($tools . '/vendor/bitexpert/phpstan-magento/extension.neon');
$cache = neonPath($tools . '/phpstan-tmp');
$analysisPaths = [$source];
$isNestedMagento = str_starts_with($magento, rtrim($source, '/') . '/');
if ($isNestedMagento) {
    $analysisPaths = [];
    foreach (scandir($source) as $entry) {
        if ($entry[0] === '.' || $entry === 'vendor') {
            continue;
        }
        $path = $source . '/' . $entry;
        $resolved = realpath($path);
        if ($resolved === false || $resolved === $magento || str_starts_with($magento, $resolved . '/')) {
            continue;
        }
        if (is_dir($path) || pathinfo($path, PATHINFO_EXTENSION) === 'php') {
            $analysisPaths[] = $path;
        }
    }
}
if ($analysisPaths === []) {
    fwrite(STDERR, "::error::No files or directories to analyse beside the Magento root in the source folder.\n");
    exit(1);
}
$paths = "    paths:\n" . implode("\n", array_map(
    static fn (string $path): string => '        - ' . neonPath($path),
    $analysisPaths
));
$vendor = neonPath($source . '/vendor/*');
$nestedMagento = $isNestedMagento
    ? '            - ' . neonPath($magento . '/*') . "\n"
    : '';

echo <<<NEON
includes:
    - {$extension}
parameters:
    level: 1
    tmpDir: {$cache}
{$paths}
    excludePaths:
        analyseAndScan:
            - {$vendor} (?)
{$nestedMagento}
NEON;
