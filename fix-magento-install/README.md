# Fix Magento

> [!NOTE]
> This action is a thin wrapper around [`graycoreio/github-actions-magento2/fix-magento-install`](https://github.com/graycoreio/github-actions-magento2/tree/main/fix-magento-install), pinned to a release. New workflows can use that action directly; see its README for the full list of inputs and outputs.

A Github Action that fixes Magento before `composer install`. 

> You probably only need this action if you're working on a Magento extension. However, if you're working on a Magento store and your CI pipeline breaks, this is probably a good first place to look for corrective measures to take.

## Inputs

See the [action.yml](./action.yml)

## Usage

```yml
name: Fix Magento Install

on:
  push:
    branches:
    - main
  pull_request:
    branches:
    - main

jobs:
  fix:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v3
    - uses: mage-os/github-actions/fix-magento-install@main
      with:
        magento_directory: path/to/magento
```
