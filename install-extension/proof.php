<?php
declare(strict_types=1);

try {
    require __DIR__ . '/common.php';
    if (($argv[1] ?? '') === '--trees' && in_array(count($argv), [4, 5], true)) {
        $source = directory($argv[2]);
        manifest($source);
        $root = isset($argv[4]) ? directory($argv[4]) : '';
        $excluded = str_starts_with($root, $source . '/') ? [substr($root, strlen($source) + 1)] : [];
        exit(runPhp('tree-proof.php', array_merge([$source, directory($argv[3])], $excluded)));
    }
    if (!in_array(count($argv), [3, 4], true)) {
        throw new RuntimeException('Usage: php proof.php MAGENTO SOURCE [STAGED], or --trees SOURCE INSTALLED [MAGENTO]');
    }
    $root = directory($argv[1]);
    $source = directory($argv[2]);
    $manifest = manifest($source);
    $name = packageName($manifest);
    $staging = directory($argv[3] ?? stagingPath($name));
    $vendor = directory(vendorPath($root));
    $metadataDirectory = $vendor . '/composer';
    $metadata = readJson($metadataDirectory . '/installed.json');
    $package = null;
    foreach ($metadata->packages ?? $metadata as $candidate) {
        if ($candidate->name === $name) {
            $package = $candidate;
            break;
        }
    }
    if ($package === null || !isset($package->{'install-path'})) {
        throw new RuntimeException('No installed path for package: ' . $name);
    }
    $installedPath = $metadataDirectory . '/' . $package->{'install-path'};
    $installed = directory($installedPath);
    $dist = $package->dist ?? new stdClass();
    $distSource = $dist->url ?? '';
    $distPath = str_starts_with($distSource, '/') ? $distSource : $root . '/' . $distSource;
    if (($dist->type ?? '') !== 'path' || realpath($distPath) !== $staging) {
        throw new RuntimeException('Installed package path-dist URL ' . ($distSource ?: '(missing)') . ' does not resolve to staging ' . $staging . '.');
    }
    if (is_link($installedPath) || !str_starts_with($installed, $vendor . '/') || $installed === $source) {
        throw new RuntimeException('Expected an installed copy under vendor: ' . $installed);
    }
    $status = runPhp('tree-proof.php', array_merge([$source, $installed], exclusions($source, $root, $vendor)));
    if ($status !== 0) {
        exit($status);
    }
    $resultFile = tempnam(sys_get_temp_dir(), 'install-extension-registration-');
    if ($resultFile === false) {
        throw new RuntimeException('Cannot create registration result file.');
    }
    try {
        $status = runPhp('registration-proof.php', [$installed, $vendor, $manifest->type ?? '', $resultFile]);
        if ($status === 0) {
            $registration = readJson($resultFile);
        }
    } finally {
        unlink($resultFile);
    }
    if ($status !== 0) {
        exit($status);
    }
    foreach ($registration->messages as $message) {
        echo $message . "\n";
    }
    if (getenv('GITHUB_OUTPUT')) {
        file_put_contents(getenv('GITHUB_OUTPUT'), 'package_path=' . $installed . "\nmodule_name=" . implode(',', $registration->modules) . "\n", FILE_APPEND);
    }
    echo 'Verified ' . $name . ' at ' . $installed . "\n";
} catch (Throwable $exception) {
    fwrite(STDERR, '::error::' . $exception->getMessage() . "\n");
    exit(1);
}
