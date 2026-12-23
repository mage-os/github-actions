# "Get Composer Version" Action

> [!NOTE]
> This action is a thin wrapper around [`graycoreio/github-actions-magento2/get-composer-version`](https://github.com/graycoreio/github-actions-magento2/tree/main/get-composer-version), pinned to a release. New workflows can use that action directly; see its README for the full list of inputs and outputs.

A Github Action that computes an installed Composer version.

## Inputs

See the [action.yml](./action.yml)

## Usage

```yml
name: Get Composer Version

on:
  push:
    branches:
    - main
  pull_request:
    branches:
    - main

jobs:
  version:
    runs-on: ubuntu-latest
    name: A job to compute an installed Composer version.
    steps:
      - uses: actions/checkout@v3
      - uses: mage-os/github-actions/get-composer-version@main
        id: get-composer-version
      - run: echo version ${{ steps.get-composer-version.outputs.version }}
        shell: bash
```
