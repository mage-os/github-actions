# Integration Tests for a Magento Package

> [!NOTE]
> This workflow is maintained here and runs on composite actions from [`graycoreio/github-actions-magento2`](https://github.com/graycoreio/github-actions-magento2), pinned to a release. Graycore removed its own `integration.yaml` in v10.0.0; to test an extension, use its [`check-extension`](https://github.com/graycoreio/github-actions-magento2/blob/main/docs/workflows/check-extension.md) workflow instead. The `advisoryIgnoreIds` matrix key is no longer read: Graycore's `fix-magento-install` applies the advisory exemptions for each Magento and Mage-OS version.

A Github Workflow that runs the Integration Tests of a Magento Package

## Inputs

See the [integration.yaml](./integration.yaml)

| Input              | Description                                                                                                                                     | Required | Default                       |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------------------------- |
| matrix             | JSON string of [version matrix for Magento](./#matrix-format). Must include a `services` key (pass `include_services: true` to the supported-version action). | true     | NULL                          |
| fail-fast          | Same as Github's [fail-fast](https://docs.github.com/en/actions/using-workflows/workflow-syntax-for-github-actions#jobsjob_idstrategyfail-fast) | false    | true                          |
| package_name       | The name of the package                                                                                                                         | true     | NULL                          |
| source_folder      | The source folder of the package                                                                                                                | false    | $GITHUB_WORKSPACE             |
| magento_directory  | The folder where Magento will be installed                                                                                                      | false    | ../magento2                   |
| magento_repository | Where to install Magento from                                                                                                                   | false    | https://mirror.mage-os.org/   |
| test_command       | The integration test command to run                                                                                                             | false    | "../../../vendor/bin/phpunit" |
| composer_cache_key | A key to version the composer cache. Can be incremented if you need to bust the cache.                                                          | false    | ""                            |

## Secrets
| Input         | Description                                                                                                                             | Required | Default |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------- |
| composer_auth | JSON string of [composer credentials](https://devdocs.magento.com/guides/v2.4/install-gde/prereq/connect-auth.html) | false    | NULL    |

###  Matrix Format

The Magento matrix format outlined by the [supported versions action.](https://github.com/mage-os/github-actions/tree/main/supported-version/supported.json) 


## Usage

```yml
name: Integration Test

on:
  push:
    branches:
    - main
  pull_request:
    branches:
    - main

jobs:
  compute_matrix:
      runs-on: ubuntu-latest
      outputs:
        matrix: ${{ steps.supported-version.outputs.matrix }}
      steps:
        - uses: actions/checkout@v2
        - uses: mage-os/github-actions/supported-version@main
          id: supported-version
        - run: echo ${{ steps.supported-version.outputs.matrix }}
  integration-workflow:
    needs: compute_matrix
    uses: mage-os/github-actions/.github/workflows/integration.yaml@main
    with:
      package_name: my-vendor/package
      matrix: ${{ needs.compute_matrix.outputs.matrix }}
      test_command: ../../../vendor/bin/phpunit ../../../vendor/my-vendor/package/Test/Integration
    secrets:
      composer_auth: ${{ secrets.COMPOSER_AUTH }}
```
