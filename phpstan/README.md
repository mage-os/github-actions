# PHPStan

Run PHPStan against a Magento 2 extension checkout using an installed Magento
project's autoloader. Set up PHP and Composer and install the extension into
Magento before calling this action. No database or running Magento store is needed.

## Inputs

| Input | Required | Default | Description |
| --- | --- | --- | --- |
| `magento_directory` | Yes | | Magento root containing the installed extension and `vendor/autoload.php`. |
| `source_folder` | No | `${{ github.workspace }}` | Extension checkout to analyse. Relative paths resolve from `$GITHUB_WORKSPACE`. |
| `level` | No | Empty | Use the config's level; a nonempty value (`0`–`10` or `max`) overrides it. The generated default uses level 1. |
| `phpstan_version` | No | Empty | Composer constraint; empty uses `phpstan/phpstan` from the extension's `composer.json`: `require-dev`, then `require`, then `^2.0`. Malformed JSON fails with an error annotation. |
| `args` | No | Empty | Additional whitespace-separated CLI arguments, such as `--memory-limit=1G`. Newlines also separate arguments. Shell quoting, expansion and commands are not interpreted; individual arguments cannot contain whitespace. |

Relative `magento_directory` paths also resolve from `$GITHUB_WORKSPACE`.
The output `log_file` points to a file under `RUNNER_TEMP` containing the
configuration-selection line, resolved constraint, installed version and PHPStan's
combined stdout/stderr. The output `configuration` exposes the selected config file
path. Both outputs are available even when analysis fails after configuration selection.

PHPStan uses the `github` error format for annotations, and its exit code determines
the analysis step's result. The action passes `--memory-limit=-1` by default.
User `args` follow all action flags and can override them (including the formatter,
level and memory limit). Relative paths in `args` resolve against
`magento_directory`, the analysis working directory.

## Configuration

The first file found in `source_folder` wins:

1. `phpstan.neon`
2. `phpstan.neon.dist`
3. `phpstan.dist.neon`

The action logs the selected configuration path. Repository configs keep their
own level, paths, includes and exclusions. Define paths relative to that config
so findings refer to the checkout; CLI paths in `args` override config paths as
usual in PHPStan. Any extra PHPStan extensions referenced by your config must be
available in your project; this action installs only PHPStan and
`bitexpert/phpstan-magento`.

Without a config, the action generates one including the isolated tool directory's
`vendor/bitexpert/phpstan-magento/extension.neon`, using level 1 and analysing PHP
files throughout `source_folder`. When Magento lies inside `source_folder`, the
config lists the source's top-level PHP files and directories separately, skipping
dot entries, `vendor`, and entries containing or resolving to the Magento root.
This prevents PHPStan walking Magento's installed dependencies and path-repository
symlink back to the checkout. The config also excludes `vendor/*` and the nested
Magento root's contents as a backstop. `Test/` is included.

Repository configs with `paths: [.]` must also account for the nested Magento
directory (typically `_ghamagento`) and their own `vendor`. Prefer explicit paths
to extension directories and PHP files: exclusions alone can still cause PHPStan
to walk dependency directories and path-repository symlinks before filtering files.

For both configurations, PHPStan runs with Magento as its working directory and
loads Magento's autoloader via `--autoload-file`. PHPStan and the Magento PHPStan
extension are installed in a directory keyed by the resolved PHPStan constraint
under `RUNNER_TEMP` and reused within the job, without changing
Magento's `composer.json` or lock file. No result cache is saved for later jobs.

## Usage

This example installs the current supported Magento release and your extension
from the checkout. Replace `vendor/my-extension` with your Composer package name.

```yaml
jobs:
  phpstan:
    runs-on: ubuntu-24.04
    permissions:
      contents: read
    steps:
      - uses: actions/checkout@v7
        with:
          persist-credentials: false

      - uses: mage-os/github-actions/supported-version@main
        id: version
        with:
          kind: latest
          include_services: 'false'

      - uses: mage-os/github-actions/setup-magento@main
        id: magento
        with:
          mode: extension
          magento_version: ${{ fromJSON(steps.version.outputs.matrix).include[0].magento }}
          php-version: ${{ fromJSON(steps.version.outputs.matrix).include[0].php }}
          tools: composer:v2

      - name: Install extension
        working-directory: ${{ steps.magento.outputs.path }}
        env:
          ADVISORY_IDS: ${{ fromJSON(steps.version.outputs.matrix).include[0].advisoryIgnoreIds }}
        run: |
          set -euo pipefail
          if [ -n "$ADVISORY_IDS" ]; then
            read -r -a ids <<< "$ADVISORY_IDS"
            composer config --no-interaction policy.advisories.ignore-id "${ids[@]}" >/dev/null 2>&1 \
              || composer config --no-interaction audit.ignore "${ids[@]}" >/dev/null 2>&1
          fi
          composer config repositories.local path "$GITHUB_WORKSPACE"
          composer require 'vendor/my-extension:@dev' --no-update --no-interaction
          composer install --no-interaction --no-progress

      - uses: mage-os/github-actions/phpstan@main
        with:
          magento_directory: ${{ steps.magento.outputs.path }}
          # source_folder defaults to the checkout, level defaults to the config.
```
