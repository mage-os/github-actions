<?php
declare(strict_types=1);

try {
    require __DIR__ . '/common.php';
    $root = directory(getenv('MAGENTO_DIRECTORY') ?: '');
    $source = directory(getenv('SOURCE_FOLDER') ?: '');
    if ($root === $source) {
        throw new RuntimeException('Magento and source must be distinct directories.');
    }
    $manifest = manifest($source);
    $name = packageName($manifest);
    $vendor = vendorPath($root);
    $staging = stagingPath($name);
    if (!is_dir($staging) && !mkdir($staging, 0777, true) && !is_dir($staging)) {
        throw new RuntimeException('Cannot create staging directory.');
    }
    $staging = directory($staging);
    foreach ([$root, $source, $vendor] as $path) {
        if ($staging === $path || str_starts_with($staging, $path . '/') || str_starts_with($path, $staging . '/')) {
            throw new RuntimeException('RUNNER_TEMP staging must be outside the checkout, Magento project, and vendor directory.');
        }
    }
    $command = ['rsync', '-a', '--delete', '--delete-excluded', '--exclude=.git'];
    foreach (exclusions($source, $root, $vendor) as $relative) {
        $escaped = str_replace(['\\', '*', '?', '[', ']'], ['\\\\', '\\*', '\\?', '\\[', '\\]'], $relative);
        $command[] = '--exclude=/' . $escaped . '/';
    }
    array_push($command, '--', $source . '/', $staging . '/');
    $process = proc_open($command, [STDIN, STDERR, STDERR], $pipes);
    if (!is_resource($process) || proc_close($process) !== 0) {
        throw new RuntimeException('Cannot stage the checkout with rsync.');
    }
    $version = $manifest->version ?? 'dev-checkout';
    $repository = [
        'type' => 'path',
        'url' => $staging,
        'canonical' => true,
        'only' => [$name],
        'options' => ['symlink' => false, 'versions' => [$name => $version]],
    ];
    // Composer config prepends repositories unless --append is requested.
    $process = proc_open([
        'composer', '--working-dir=' . $root, 'config', '--no-interaction',
        'repositories.install-extension-' . hash('sha256', $name), '--json',
        json_encode($repository, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
    ], [STDIN, STDERR, STDERR], $pipes);
    if (!is_resource($process) || proc_close($process) !== 0) {
        throw new RuntimeException('Cannot configure the checkout path repository.');
    }
    echo $name . ':' . (isset($manifest->version) ? $version : '@dev');
} catch (Throwable $exception) {
    fwrite(STDERR, '::error::' . $exception->getMessage() . "\n");
    exit(1);
}
