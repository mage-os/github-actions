# Install Extension

Install an extension checkout into a Magento project created by `setup-magento`, then prove that the installed files and Magento module registration match the checkout. PHP **8.1 or newer**, Composer 2, and `rsync` must be on `PATH`. Older PHP versions fail before staging with a clear `::error::` message. GitHub-hosted Ubuntu runners include `rsync`; other runners must provide it. PHP needs SimpleXML for module discovery. The proof loads Composer's bundled git export-ignore filter from its PHAR (or a distribution's Composer autoloader).

## Usage

```yaml
- uses: actions/checkout@v7
- uses: mage-os/github-actions/setup-magento@main
  id: magento
  with:
    mode: extension
    php-version: '8.4'
- uses: mage-os/github-actions/install-extension@main
  id: extension
  with:
    magento_directory: ${{ steps.magento.outputs.path }}
    # Omit source_folder when the workspace root is the extension checkout.
    # source_folder: _test/demo-package
    # composer_auth: ${{ secrets.COMPOSER_AUTH }}
    # advisory_ignore_ids: 'PKSA-example-id'
```

Supply the advisory IDs for the Magento release under test, for example `advisoryIgnoreIds` from the `supported-version` matrix. They use the same `policy.advisories.ignore-id`, then `audit.ignore`, compatibility fallback as the setup-magento test workflow.

## Inputs

| Input | Default | Description |
| --- | --- | --- |
| `magento_directory` | Required | Magento project path; use the `setup-magento` output `path`. |
| `source_folder` | `${{ github.workspace }}` | Original extension checkout, absolute or relative to the workspace. |
| `composer_auth` | Empty | JSON auth credentials passed as `COMPOSER_AUTH` to Composer. |
| `advisory_ignore_ids` | Empty | Space-separated advisory IDs to ignore for the selected release. |

## Outputs

| Output | Description |
| --- | --- |
| `package_path` | Absolute installed copy directory under Magento's Composer vendor directory. |
| `module_name` | Registered module name; comma-separated and sorted for multiple modules, empty for packages without modules. |

## Staging and verification

The action refreshes `$RUNNER_TEMP/install-extension/<sanitised package name>` with `rsync -a --delete --delete-excluded`. The directory name is the manifest package name with `/` replaced by `-`, followed by `-` and the first 12 hexadecimal characters of its SHA-256 hash (for example `vendor-package-<hash>`). Different packages have separate staging directories, so calls for different packages in one job preserve each other's staged checkout; another call for the same package refreshes its staging directory. It excludes `.git` entries and top-level `vendor`. If the real Magento directory is inside the real source directory, it also excludes that subtree. This supports `setup-magento` extension mode with `_ghamagento` inside the workspace, a source subfolder such as `_test/demo-package`, and a Magento root outside the checkout. Staging must be outside the source, Magento, and vendor directories. `COMPOSER_VENDOR_DIR` takes precedence over the project's `config.vendor-dir`; a relative override is resolved from the Magento root. A vendor directory nested inside the original source is also excluded from staging and comparison.

The package name always comes from the source manifest. A canonical, first-priority path repository points at staging, is restricted to this package, and sets `symlink: false` so vendor always holds a copy. The action adds the repository using `composer config`, which prepends repositories by default and preserves the project JSON structure. The action requires the checkout's explicit Composer version when present, or `@dev` with a deterministic `dev-checkout` path version otherwise. It configures advisory exceptions, then runs `composer install`.

Separate staging lets different packages in different Magento projects coexist in one job. Each installation call needs a fresh project created with `--no-install`. A second call into the same Magento project is **not supported**: the first call creates `composer.lock`, and `composer require --no-update` does not update that lock for another package. Re-running proof against an existing installation is supported.

Proof reads Composer 2's `installed.json`, verifies the package's path-dist URL resolves to staging, and compares the installed files against the **original checkout**. A staging omission therefore cannot pass unnoticed. Comparison ignores VCS entries, top-level `vendor`, the nested Magento subtree, and paths excluded by the original checkout's `.gitattributes` export-ignore rules. Composer path installs do **not** apply `archive.exclude`, so files such as the demo module's `Test/**` and `README.md` are compared. It follows Composer's path-mirror treatment of broken links and links outside the checkout; internal symlinks are compared by their link targets. File contents use size and SHA-256 comparison, and failures list every differing, missing, or extra file. Empty directories, timestamps, and permissions are not compared.

Module discovery walks the **installed** tree to a maximum depth of five, skipping `vendor` at every depth, `Test` directories, and the same VCS directories as the tree comparison. For each discovered `etc/module.xml`, a separate PHP process loads Magento's `vendor/autoload.php` and checks `ComponentRegistrar` resolves the module to its corresponding directory in the installed package. The tree comparison runs in its own PHP process, so Composer's PHAR autoloader never shares a process with Magento's autoloader. Registration results use a temporary JSON file, separate from diagnostic output. This requires neither `app/etc/config.php` nor a database. Keep each package's staging directory intact for subsequent proof runs.

## Run proof again

From a checkout of this actions repository, with the original extension still available:

```bash
php install-extension/proof.php "$MAGENTO_DIRECTORY" "$SOURCE_FOLDER"
```

An optional third argument specifies the staging directory; otherwise proof derives the per-package directory from `RUNNER_TEMP` and the original source manifest. Outputs are appended to `GITHUB_OUTPUT` only after all checks succeed.

The tree comparison can also run without an installed Magento project:

```bash
php install-extension/proof.php --trees /tmp/checkout /tmp/installed
# Optional last argument excludes a Magento project nested inside the checkout:
php install-extension/proof.php --trees /tmp/checkout /tmp/installed /tmp/checkout/_ghamagento
```

The checkout must contain `composer.json`; tree-only mode still requires Composer on `PATH`. Missing or unreadable manifests report a one-line error. Every proof command exits nonzero on a difference.
