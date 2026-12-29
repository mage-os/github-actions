# Setup DI Compile

> [!NOTE]
> This action is a thin wrapper around [`graycoreio/github-actions-magento2/setup-di-compile`](https://github.com/graycoreio/github-actions-magento2/tree/main/setup-di-compile), pinned to a release. New workflows can use that action directly; see its README for the full list of inputs and outputs.

A GitHub Action that enables all Magento modules and runs `bin/magento setup:di:compile`.

The caller is responsible for repository checkout, PHP and Composer setup, and `composer install`. This action only performs module enablement and DI compilation.

## Inputs

| Input | Required | Default | Description |
|---|---|---|---|
| `path` | No | `.` | Path to the Magento root directory. |

## Usage

```yaml
name: DI Compile

on:
  push:
    paths:
      - '**/*.php'
      - '**/*.xml'
      - 'composer.json'
      - 'composer.lock'

jobs:
  compile:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: shivammathur/setup-php@v2
        with:
          php-version: '8.3'
          tools: composer:v2
          coverage: none

      - run: composer install

      - uses: mage-os/github-actions/setup-di-compile@<release-version>
        with:
          path: .
```

## Migration

This implementation introduces a breaking change to the action's public contract.

The `php_version` and `composer_version` inputs have been removed.

Before upgrading, calling workflows must ensure that:

- The repository has been checked out.
- Compatible PHP and Composer versions have been configured.
- Composer dependencies have been installed.
- The Magento root directory is accessible through the `path` input.

Dependency caching and changed-files filtering are also the responsibility of the calling workflow.

Existing workflows that delegate environment preparation to this action will fail after upgrading unless these prerequisites are provided.

## Version Compatibility

Version `v2.0.0` uses the previous implementation, which handles repository checkout, PHP and Composer setup, and dependency installation internally.

The usage example above requires a release containing the new lean implementation.

Replace `<release-version>` with a published release that supports the `path` input and the new action contract.

Existing workflows relying on the previous behaviour should remain pinned to `v2.0.0` until they have been migrated.

Avoid referencing `@main` in production workflows, as changes to the default branch may introduce breaking changes.
