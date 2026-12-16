<?php
declare(strict_types=1);

try {
    require __DIR__ . '/common.php';
    $source = directory($argv[1]);
    $installed = directory($argv[2]);
    manifest($source);
    $excluded = array_slice($argv, 3);
    require __DIR__ . '/composer-runtime.php';
    $git = new Composer\Package\Archiver\GitExcludeFilter($source);
    $left = fileTree($source, $excluded);
    $right = fileTree($installed, $excluded);
    $paths = array_unique(array_merge(array_keys($left), array_keys($right)));
    sort($paths);
    $differences = [];
    foreach ($paths as $path) {
        if ($git->filter('/' . $path, false)) {
            continue;
        }
        // Path mirroring omits broken links and links pointing outside the source.
        if (isset($left[$path]) && is_link($left[$path])) {
            $target = realpath($left[$path]);
            if ($target === false || !str_starts_with($target, $source . '/')) {
                continue;
            }
        }
        if (!isset($left[$path]) || !isset($right[$path])) {
            $differences[] = $path . ': only in the ' . (isset($left[$path]) ? 'checkout' : 'installed copy');
        } elseif (is_link($left[$path]) || is_link($right[$path])) {
            if (!is_link($left[$path]) || !is_link($right[$path]) || readlink($left[$path]) !== readlink($right[$path])) {
                $differences[] = $path . ': differs (symlink)';
            }
        } elseif (filesize($left[$path]) !== filesize($right[$path]) || hash_file('sha256', $left[$path]) !== hash_file('sha256', $right[$path])) {
            $differences[] = $path . ': differs';
        }
    }
    if ($differences) {
        throw new RuntimeException("Installed package differs from the checkout:\n" . implode("\n", $differences));
    }
    echo "File trees match (VCS/export-ignore exclusions applied).\n";
} catch (Throwable $exception) {
    fwrite(STDERR, '::error::' . $exception->getMessage() . "\n");
    exit(1);
}
