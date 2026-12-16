<?php
declare(strict_types=1);

function moduleDirectories(string $root, string $relative = '', int $depth = 1): array
{
    if ($depth > 5) {
        return [];
    }
    $modules = [];
    foreach (new FilesystemIterator($root . '/' . $relative, FilesystemIterator::SKIP_DOTS) as $entry) {
        if ($entry->isDir() && !$entry->isLink()
            && !in_array($entry->getFilename(), ['vendor', 'Test'], true)
            && !in_array($entry->getFilename(), VCS_DIRECTORIES, true)) {
            $modules += moduleDirectories($root, $relative . $entry->getFilename() . '/', $depth + 1);
        } elseif ($entry->isFile() && $entry->getFilename() === 'module.xml' && basename(dirname($entry->getPathname())) === 'etc') {
            $xml = simplexml_load_file($entry->getPathname(), SimpleXMLElement::class, LIBXML_NONET);
            if ($xml === false || !isset($xml->module['name'])) {
                throw new RuntimeException('Cannot read module name from ' . $relative . 'module.xml');
            }
            $modules[(string) $xml->module['name']] = directory(dirname(dirname($entry->getPathname())));
        }
    }
    return $modules;
}

try {
    require __DIR__ . '/common.php';
    $installed = directory($argv[1]);
    $vendor = directory($argv[2]);
    $modules = moduleDirectories($installed);
    if (($argv[3] ?? '') === 'magento2-module' && !$modules) {
        throw new RuntimeException('Installed Magento module package has no discoverable etc/module.xml.');
    }
    $messages = [];
    if ($modules) {
        require $vendor . '/autoload.php';
        $registrar = new Magento\Framework\Component\ComponentRegistrar();
        foreach ($modules as $module => $expected) {
            $registered = $registrar->getPath(Magento\Framework\Component\ComponentRegistrar::MODULE, $module);
            if (!$registered || realpath($registered) !== $expected) {
                throw new RuntimeException($module . ' is not registered from the installed checkout (found: ' . ($registered ?: 'nowhere') . ', expected: ' . $expected . ').');
            }
            $messages[] = $module . ' registered at ' . $expected;
        }
    }
    $names = array_keys($modules);
    sort($names);
    if (file_put_contents($argv[4], json_encode(['modules' => $names, 'messages' => $messages], JSON_THROW_ON_ERROR)) === false) {
        throw new RuntimeException('Cannot write registration result file.');
    }
} catch (Throwable $exception) {
    fwrite(STDERR, '::error::' . $exception->getMessage() . "\n");
    exit(1);
}
