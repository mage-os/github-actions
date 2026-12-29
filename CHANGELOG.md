# Changelog

All notable changes to this project will be documented in this file. See [standard-version](https://github.com/conventional-changelog/standard-version) for commit guidelines.

## [3.0.0](https://github.com/mage-os/github-actions/compare/v2.1.4...v3.0.0) (2026-12-29)


### ⚠ BREAKING CHANGES

* **coding-standard:** the coding standard is installed into the vendor/ directory of the code under test. Dependencies already installed there are removed.

### Features

* **coding-standard:** sync coding-standard and semver-compare from Graycore v10.0.0 ([3ba7aab](https://github.com/mage-os/github-actions/commit/3ba7aab8cf1d4e70e5bc2d23035a03cef584750e))


### Bug Fixes

* **coding-standard:** keep the standard's install out of the project ([5aa9f6d](https://github.com/mage-os/github-actions/commit/5aa9f6ddabb411fe0177a01b56dd9f31e768a781))
* **supported-version:** ignore the new predis 2.x advisories ([b4ffb70](https://github.com/mage-os/github-actions/commit/b4ffb70505537704188089b9ee6e4c627d3f25ed))

## [2.1.4](https://github.com/mage-os/github-actions/compare/v2.1.3...v2.1.4) (2026-12-28)


### Bug Fixes

* **warden:** pass the requested database to Warden ([6a6e806](https://github.com/mage-os/github-actions/commit/6a6e8064ef08b407c78377163b9687990f9ad164))

## [2.1.3](https://github.com/mage-os/github-actions/compare/v2.1.2...v2.1.3) (2026-12-18)


### Bug Fixes

* **supported-version:** run Composer 2.11.4 and Mage-OS 3.x on PHP 8.5 ([cc57efe](https://github.com/mage-os/github-actions/commit/cc57efe68f5b1445b267380ee55a6440c837604c))

## [2.1.2](https://github.com/mage-os/github-actions/compare/v2.1.1...v2.1.2) (2026-12-17)


### Bug Fixes

* **supported-version:** end Magento 2.4.7, 2.4.8 and 2.4.9 on Adobe's May 31 dates ([#418](https://github.com/mage-os/github-actions/issues/418)) ([51e454e](https://github.com/mage-os/github-actions/commit/51e454e2191d25257b7c6196d0c0ea84b5ffaa6b))

## [2.1.1](https://github.com/mage-os/github-actions/compare/v2.1.0...v2.1.1) (2026-12-14)


### Bug Fixes

* **supported-version:** unblock Mage-OS 2.0.0 and 2.1.0, date 4.2.0 to 2026-12-14 ([99df699](https://github.com/mage-os/github-actions/commit/99df699cd82dadea0533ff6e41d242739d930d38))

## [2.1.0](https://github.com/mage-os/github-actions/compare/v2.0.0...v2.1.0) (2026-12-12)


### Features

* **supported-version:** add Mage-OS 4.1.0 (Magento 2.4.9) ([6859198](https://github.com/mage-os/github-actions/commit/685919851c4c2023c03b0161b0553b312431045d))
* **supported-version:** add Mage-OS 4.2.0 (Magento 2.4.9) ([#407](https://github.com/mage-os/github-actions/issues/407)) ([9c900c3](https://github.com/mage-os/github-actions/commit/9c900c3c8214a121f19fc11cdddc29e834f0d2b3))


### Bug Fixes

* **supported-version:** ignore the predis and jwt-framework advisories per version ([#406](https://github.com/mage-os/github-actions/issues/406)) ([b06452b](https://github.com/mage-os/github-actions/commit/b06452b362f12a3049e4b8889e140b2879c5e346))

## [2.0.0](https://github.com/mage-os/github-actions/compare/v1.7.3...v2.0.0) (2026-12-01)


### ⚠ BREAKING CHANGES

* **setup-magento:** Previously, when using setup-magento in extension mode, the magento 2 repo root was ../magento2 (outside of the extension folder). Due to interactions with `cache-magento` we need to keep magento inside the GITHUB_WORKSPACE (the root repo). We now do this in the `_ghamagento` folder. If you rely on the `steps.setup-magento.outputs.path` nothing changes for you. But, if you hardcoded the path, it's likely broken.
* **coding-standard:** simplify action architecture ([#342](https://github.com/mage-os/github-actions/issues/342))
* **supported-version:** bump node runtime to v24 ([#323](https://github.com/mage-os/github-actions/issues/323))

### Features

* **coding-standard:** simplify action architecture ([#342](https://github.com/mage-os/github-actions/issues/342)) ([bc96953](https://github.com/mage-os/github-actions/commit/bc969536f15f610aba956bd5b42b5d858eb1ca72))
* **integration:** compute services from matrix ([#354](https://github.com/mage-os/github-actions/issues/354)) ([7c8ffc3](https://github.com/mage-os/github-actions/commit/7c8ffc399d5063e3f6e68195b0a8092a2bb0a520))
* **nx-integration-tests:** test the modules of changed integration tests and say when none ran ([#402](https://github.com/mage-os/github-actions/issues/402)) ([8132573](https://github.com/mage-os/github-actions/commit/81325736f6ad1d6f1f13e9f7d0029badfc4bdd9f))
* **setup-install:** create new action ([#349](https://github.com/mage-os/github-actions/issues/349)) ([efc18f2](https://github.com/mage-os/github-actions/commit/efc18f226172ee2189696810a4eec5849f6c02e1))
* **setup-magento:** add composer_auth support ([#357](https://github.com/mage-os/github-actions/issues/357)) ([ce7a25a](https://github.com/mage-os/github-actions/commit/ce7a25a762b111aa7586a3f9c5de99bb558510fe))
* **setup-magento:** align with upstream defaults ([#355](https://github.com/mage-os/github-actions/issues/355)) ([6e58a15](https://github.com/mage-os/github-actions/commit/6e58a15b0e7e5c9143e450a53104b1f41b7701c7))
* **setup-magento:** change extension working dir to _ghamagento ([#367](https://github.com/mage-os/github-actions/issues/367)) ([f9f4ef4](https://github.com/mage-os/github-actions/commit/f9f4ef4b0b38fd0044568d20670626395a1d0893))
* **setup-magento:** mkdir app/etc to allow prevent composer plugin crashing ([#368](https://github.com/mage-os/github-actions/issues/368)) ([f54dcc5](https://github.com/mage-os/github-actions/commit/f54dcc597c4ad781a7bb4ad7f815e0f71b258d4b))
* **supported-version:** add Mage-OS 3.0.0 (Magento 2.4.9) ([#376](https://github.com/mage-os/github-actions/issues/376)) ([79e4317](https://github.com/mage-os/github-actions/commit/79e43176e4ae2dece2a8f3bbbda6988a984e1f1c))
* **supported-version:** add Mage-OS 3.1.0 (Magento 2.4.9) ([e0c31ee](https://github.com/mage-os/github-actions/commit/e0c31eed9a0b25ea326321c7d68f3390d508e5ad))
* **supported-version:** add Mage-OS 3.2.0 (Magento 2.4.9) ([#384](https://github.com/mage-os/github-actions/issues/384)) ([82ef67c](https://github.com/mage-os/github-actions/commit/82ef67cec10b55655238f120751941c7fdd89f77))
* **supported-version:** add Mage-OS 3.3.0 (Magento 2.4.9) ([3c8a297](https://github.com/mage-os/github-actions/commit/3c8a297d06b749d39f5c9a34cafedeb938a4cdd8))
* **supported-version:** add Mage-OS 3.4.0 (Magento 2.4.9) ([137dd95](https://github.com/mage-os/github-actions/commit/137dd95318d0411b542b7eadf9372540e1d10675))
* **supported-version:** add Mage-OS 3.5.0 (Magento 2.4.9) ([#391](https://github.com/mage-os/github-actions/issues/391)) ([d27b0e8](https://github.com/mage-os/github-actions/commit/d27b0e883b655809e7399c8e5c831e1f6f503f3e))
* **supported-version:** add Mage-OS 3.6.0 (Magento 2.4.9) ([f34b549](https://github.com/mage-os/github-actions/commit/f34b549a2e606f38ca188872e720cd4622dd691f))
* **supported-version:** add Mage-OS 4.0.0 (Magento 2.4.9) ([#394](https://github.com/mage-os/github-actions/issues/394)) ([9038346](https://github.com/mage-os/github-actions/commit/9038346867d50375fd0c7427755d3e9496abbbd1))
* **supported-version:** add recent kind ([#321](https://github.com/mage-os/github-actions/issues/321)) ([e2494ac](https://github.com/mage-os/github-actions/commit/e2494acd7923a39387a0f390caf71e9d8865a2e7))
* **supported-version:** add services configuration ([#353](https://github.com/mage-os/github-actions/issues/353)) ([bf803e8](https://github.com/mage-os/github-actions/commit/bf803e8f7f06b3cddbd33893f4b5f94613f3e097))
* **supported-version:** bump node runtime to v24 ([#323](https://github.com/mage-os/github-actions/issues/323)) ([2189663](https://github.com/mage-os/github-actions/commit/2189663060a881cb7369de054ab9e2d41e2bf377))
* **supported-version:** revise v2.4.6-p14 eol for adjustments from adobe ([#325](https://github.com/mage-os/github-actions/issues/325)) ([378ec1b](https://github.com/mage-os/github-actions/commit/378ec1b16af3658a0581bb9521002d5142e51ac4))
* **warden:** serve the environment for browser-based tests ([f0cbb65](https://github.com/mage-os/github-actions/commit/f0cbb65e77e4681be975c71c47250ac7d90a4103))


### Bug Fixes

* **cache-magento:** address `set-output` deprecation ([#231](https://github.com/mage-os/github-actions/issues/231)) ([#326](https://github.com/mage-os/github-actions/issues/326)) ([2edb83e](https://github.com/mage-os/github-actions/commit/2edb83ea12a621ed98d44f8685431001060c6b6d))
* **coding-standard:** install the standard beside the code, not in it ([b74450c](https://github.com/mage-os/github-actions/commit/b74450c3d017787406682dc18e0563f227eb16a2))
* **integration:** apply the ignore list to the setup self-tests too ([366a9d0](https://github.com/mage-os/github-actions/commit/366a9d0f080fada0973014fb523484e65caf8b31))
* **integration:** cover magento 2.4.7-p10, which fails the same way ([5a1cf26](https://github.com/mage-os/github-actions/commit/5a1cf26440d961c61bb1d2a3aa9a8a9a5ee0d0f5))
* **integration:** ignore unresolvable advisories per version ([48b11bc](https://github.com/mage-os/github-actions/commit/48b11bc563c1800efd0cb49b408597e22662d5c4))
* **integration:** set the ignore list before the require that resolves ([fa10d26](https://github.com/mage-os/github-actions/commit/fa10d26b7bb252a223605861a83154cff77cccb5))
* **nx:** exclude abstract test base classes from phpunit.xml.dist at setup time ([#381](https://github.com/mage-os/github-actions/issues/381)) ([76da81b](https://github.com/mage-os/github-actions/commit/76da81b0575e1ecb0f7cfe9efd96137a5ba440f7))
* **supported-version:** bump Composer 2.9.8 to 2.10.2 ([#386](https://github.com/mage-os/github-actions/issues/386)) ([3de8427](https://github.com/mage-os/github-actions/commit/3de8427589f68a9ddc6bda11b93687d8bfce9a84))
* **supported-version:** bump pinned Composer versions for GHSA-f9f8-rm49-7jv2 ([#362](https://github.com/mage-os/github-actions/issues/362)) ([603ebb6](https://github.com/mage-os/github-actions/commit/603ebb6a6d4731199dd1000aa890f5371c9cab2a))
* **supported-version:** filter uninstallable versions from usable kind ([#319](https://github.com/mage-os/github-actions/issues/319)) ([0590231](https://github.com/mage-os/github-actions/commit/0590231b6df72fcb90092721c14d45f9a073b5fd))
* **supported-version:** model MariaDB as a separate service from MySQL ([#370](https://github.com/mage-os/github-actions/issues/370)) ([d576499](https://github.com/mage-os/github-actions/commit/d5764995df2ec33f980286e472155ebe02d2c668))
* **supported-version:** override mysql to mysql:8.4 for Mage-OS 3.0.0 ([#377](https://github.com/mage-os/github-actions/issues/377)) ([679f125](https://github.com/mage-os/github-actions/commit/679f1259748199894b5ac306ae9635d161b96687))
* **supported-version:** require RabbitMQ 4.3 for the Magento nightly lane ([#390](https://github.com/mage-os/github-actions/issues/390)) ([0edb92b](https://github.com/mage-os/github-actions/commit/0edb92b8383fdd896e4207f4c0d8d4346d1c77f7))
* **supported-version:** run MariaDB 11+ versions on ubuntu-24.04 ([#400](https://github.com/mage-os/github-actions/issues/400)) ([7de5b1c](https://github.com/mage-os/github-actions/commit/7de5b1c692d7df8557102e24803f78b5f23a3523)), closes [#399](https://github.com/mage-os/github-actions/issues/399)
* sync root package-lock.json with package.json ([#383](https://github.com/mage-os/github-actions/issues/383)) ([4b7fa36](https://github.com/mage-os/github-actions/commit/4b7fa36c3ed835e585958b1b8221d0f3d7521fbe))
* **workflows:** also exclude *AbstractTest.php suffix from Mage-OS suite ([#374](https://github.com/mage-os/github-actions/issues/374)) ([bded228](https://github.com/mage-os/github-actions/commit/bded22865864a847b7588566660104343eaf2eb7))
* **workflows:** also filter abstract test base classes out of matrix shards ([#375](https://github.com/mage-os/github-actions/issues/375)) ([3fd484a](https://github.com/mage-os/github-actions/commit/3fd484ad5df353728af1111b1d75639a136bae29))
* **workflows:** emit &lt;file&gt; for .php entries in Mage-OS testsuite ([#372](https://github.com/mage-os/github-actions/issues/372)) ([6cacbc6](https://github.com/mage-os/github-actions/commit/6cacbc6aad786012af6a7753e22fc7b9a637a839))
* **workflows:** exclude abstract test base classes from Mage-OS suite ([#373](https://github.com/mage-os/github-actions/issues/373)) ([eeb9ac2](https://github.com/mage-os/github-actions/commit/eeb9ac2cabf88c2b3afdeffb381decdf6b02462e))
* **workflows:** run the Mage-OS Suite testsuite, not a removed one ([#371](https://github.com/mage-os/github-actions/issues/371)) ([8118ba2](https://github.com/mage-os/github-actions/commit/8118ba2c42cd4f86d608f8acc70966a2c593bb83))

## [1.7.3](https://github.com/mage-os/github-actions/compare/v1.7.2...v1.7.3) (2025-12-30)


### Bug Fixes

* pin specific composer 2 versions for historic Magento releases ([#311](https://github.com/mage-os/github-actions/issues/311)) ([2c91044](https://github.com/mage-os/github-actions/commit/2c9104414c566df126c2e9bc8bd20b614a973bcf))
* **supported-version:** handle semver-ish values from old magento verisons ([#309](https://github.com/mage-os/github-actions/issues/309)) ([b860bf9](https://github.com/mage-os/github-actions/commit/b860bf973e17cce91a7d730123b23632e3355574))

## [1.7.2](https://github.com/mage-os/github-actions/compare/v1.7.1...v1.7.2) (2025-12-13)


### Bug Fixes

* 'invalid kind provided' when defining `usable` type ([#305](https://github.com/mage-os/github-actions/issues/305)) ([dcc08f9](https://github.com/mage-os/github-actions/commit/dcc08f9bdfbd27e6fb306e4b644a1deb5007b423))

## [1.7.1](https://github.com/mage-os/github-actions/compare/v1.7.0...v1.7.1) (2025-11-05)


### Bug Fixes

* allow matrix testing without EOL versions ([#299](https://github.com/mage-os/github-actions/issues/299)) ([ce264fc](https://github.com/mage-os/github-actions/commit/ce264fce26500bb510af0ec6f9cf21805def7f5c))

## [1.7.0](https://github.com/mage-os/github-actions/compare/v1.6.1...v1.7.0) (2025-04-09)


### Features

* add new releases to the version matrix ([#286](https://github.com/mage-os/github-actions/issues/286)) ([45c08cf](https://github.com/mage-os/github-actions/commit/45c08cf6c472d2268cb0e167776e1b480f2797db))

## [1.6.1](https://github.com/mage-os/github-actions/compare/v1.6.0...v1.6.1) (2025-04-08)


### Bug Fixes

* remove code coverage output from integration tests ([975d8ee](https://github.com/mage-os/github-actions/commit/975d8eef1978deb926de2229185436db52b98d8d))

## [1.6.0](https://github.com/mage-os/github-actions/compare/v1.5.0...v1.6.0) (2025-03-07)


### Features

* run setup:di:compile on push ([#116](https://github.com/mage-os/github-actions/issues/116)) ([22aca78](https://github.com/mage-os/github-actions/commit/22aca78cc8c648549b7a139fd2739ac9e8db916d))

## [1.5.0](https://github.com/mage-os/github-actions/compare/v1.4.0...v1.5.0) (2024-12-30)


### Features

* add magento releases 2.4.4-p9, 2.4.5-p8, 2.4.6-p6, and 2.4.7-p1 ([#226](https://github.com/mage-os/github-actions/issues/226)) ([a326271](https://github.com/mage-os/github-actions/commit/a3262710f1f605bf468b6fe70d5f1a5bd47b6bb4))
* add new releases to the version matrix ([#232](https://github.com/mage-os/github-actions/issues/232)) ([b633b21](https://github.com/mage-os/github-actions/commit/b633b2120a2157aa13c3e7dd71b1cdbc0045e5d9))
* add project versions ([#110](https://github.com/mage-os/github-actions/issues/110)) ([f7f0504](https://github.com/mage-os/github-actions/commit/f7f0504691b19689227b4db17d333bca62f80cc0))
* add releases 2.4.4-p6, 2.4.5-p5 and 2.4.6-p3 ([#169](https://github.com/mage-os/github-actions/issues/169)) ([2086708](https://github.com/mage-os/github-actions/commit/2086708ffc708b7685b579027163340a4ddfa44f))
* add support for v2.3.7 on new vms ([#67](https://github.com/mage-os/github-actions/issues/67)) ([2824849](https://github.com/mage-os/github-actions/commit/28248496e0979dff3cb255abbfff84cdebd5697b))
* add upcoming release for mage-os 1.0.2 ([#223](https://github.com/mage-os/github-actions/issues/223)) ([f1b13e8](https://github.com/mage-os/github-actions/commit/f1b13e8984ec13e1a154e737c8494470f88b9a21))
* add upcoming release Mage-OS 1.0.3 to supported-version matrix ([#229](https://github.com/mage-os/github-actions/issues/229)) ([6e50d0d](https://github.com/mage-os/github-actions/commit/6e50d0d8de09da49ce12473b2577a2277e4d701e))
* **coding-standard:** add `ignore_warnings` flag ([#147](https://github.com/mage-os/github-actions/issues/147)) ([4e21b18](https://github.com/mage-os/github-actions/commit/4e21b18ee9187253fc5d172d0ad1439bf304872e))
* **get-composer-version:** create new action ([#145](https://github.com/mage-os/github-actions/issues/145)) ([bc840e1](https://github.com/mage-os/github-actions/commit/bc840e13727b4273aa9c22e4116a05cde58b046d))
* **semver-compare:** add new Github action ([#146](https://github.com/mage-os/github-actions/issues/146)) ([01e4ccb](https://github.com/mage-os/github-actions/commit/01e4ccbc54ebe8996c3f25d777a0b4fdc1288e13))
* **supported-versions:** add release date ([#100](https://github.com/mage-os/github-actions/issues/100)) ([5599a0d](https://github.com/mage-os/github-actions/commit/5599a0d2e790952fbdfbbc23b9a1c92aa26eed35))


### Bug Fixes

* add missing build for 1.4.0 of supported versions ([#64](https://github.com/mage-os/github-actions/issues/64)) ([e48a346](https://github.com/mage-os/github-actions/commit/e48a3463c5054012f748bb64eca2bab51220cdc0))
* coding-standard-baseline: Run baseline test on modified files only (fixes [#227](https://github.com/mage-os/github-actions/issues/227)) ([#228](https://github.com/mage-os/github-actions/issues/228)) ([e29ea44](https://github.com/mage-os/github-actions/commit/e29ea44597d69cf743bc172fd84b8f9f238ff3b6))
* continue to use elasticsearch instead of opensearch for now ([#224](https://github.com/mage-os/github-actions/issues/224)) ([dd47d22](https://github.com/mage-os/github-actions/commit/dd47d22478c7fae917f48261d9a32b0ca04aec3c))
* make es8 run correctly in integration tests ([#66](https://github.com/mage-os/github-actions/issues/66)) ([85d11af](https://github.com/mage-os/github-actions/commit/85d11af76e15b6728c3cd1e4d8fb45289b2b1c8c))
* pass correct repo url for nightly ([#158](https://github.com/mage-os/github-actions/issues/158)) ([b645c23](https://github.com/mage-os/github-actions/commit/b645c2327debb49615e1110064c35732aa1b59f4))
* PHPcs baseline composer conflicts ([bf34ec4](https://github.com/mage-os/github-actions/commit/bf34ec4964e683e47b442f82d1cdb0d74b01de69))
* **supported-versions:** nightly build matrix tag ([#152](https://github.com/mage-os/github-actions/issues/152)) ([7f1821f](https://github.com/mage-os/github-actions/commit/7f1821f6ac3faff2e2384212f33fcfdcc8cf4573))
* switch from tj-actions/changed-files to dorny/paths-filter ([87fe77f](https://github.com/mage-os/github-actions/commit/87fe77f8a8dcf6828317894c4b849c4be041853f))
* use exact version of elasticsearch since there is no 8.11 tag ([#225](https://github.com/mage-os/github-actions/issues/225)) ([b4f27f1](https://github.com/mage-os/github-actions/commit/b4f27f19e5196ba6be3b6007cd3e71a40471aa4f))

## [1.4.0](https://github.com/mage-os/github-actions/compare/v1.3.0...v1.4.0) (2023-06-20)


### Features

* make phpcs severity level configurable ([#130](https://github.com/mage-os/github-actions/issues/130)) ([81a1eb2](https://github.com/mage-os/github-actions/commit/81a1eb2273864842286a4427519c9d29146c5ac8))
* **supported-version:** validate custom_versions ([5c19804](https://github.com/mage-os/github-actions/commit/5c198049f7002fff785d07f344f3773ce92e2c0f))


### Bug Fixes

* **supported-version:** falsiness of custom_versions ([c9b7f41](https://github.com/mage-os/github-actions/commit/c9b7f41525923edd1fc40b635d776ad5c2ebf6ec))

## [1.3.0](https://github.com/graycoreio/github-actions-magento2/compare/v1.2.0...v1.3.0) (2023-03-15)


### Features

* add `cache-magento` action ([#87](https://github.com/graycoreio/github-actions-magento2/issues/87)) ([f5d43a5](https://github.com/graycoreio/github-actions-magento2/commit/f5d43a5184d20dc60b5e45d47b9d14300eb14754))
* add `fix-magento` action ([#86](https://github.com/graycoreio/github-actions-magento2/issues/86)) ([856d2df](https://github.com/graycoreio/github-actions-magento2/commit/856d2df4819a5d0cdff6087a005ca966c7d409c0))
* add rabbitmq images with management plugin ([#125](https://github.com/graycoreio/github-actions-magento2/issues/125)) ([0f31e40](https://github.com/graycoreio/github-actions-magento2/commit/0f31e401b775c085720176a4ac7626c45d2b07d0))
* **get-magento-version:** add get-magento-version action ([#72](https://github.com/graycoreio/github-actions-magento2/issues/72)) ([fd858c3](https://github.com/graycoreio/github-actions-magento2/commit/fd858c30633e97bdc93cc8c2fe7adaef99a6bf7c))
* **setup-magento:** add a new action to setup Magento ([#76](https://github.com/graycoreio/github-actions-magento2/issues/76)) ([7b74ff7](https://github.com/graycoreio/github-actions-magento2/commit/7b74ff738699d86aafed7690464302b1f07e59d0))
* **supported-version:** dynamically compute ([#120](https://github.com/graycoreio/github-actions-magento2/issues/120)) ([dbc889f](https://github.com/graycoreio/github-actions-magento2/commit/dbc889f7cea548d319a5cd206269b007319d53ec))
* **supported-version:** Magento v2.4.6 ([d3b1ab6](https://github.com/graycoreio/github-actions-magento2/commit/d3b1ab6b344b6a1ff705d2e57ad400ab506456be))


### Bug Fixes

* **installation-test:** handle non-range composer versions ([c136c11](https://github.com/graycoreio/github-actions-magento2/commit/c136c111d923fa3c9d4f3fbeb38cd81d593168da))
* **supported-versions:** GA Ubuntu-22.04 release ([#110](https://github.com/graycoreio/github-actions-magento2/issues/110)) ([b0e1a0a](https://github.com/graycoreio/github-actions-magento2/commit/b0e1a0a9439be892062a6f05161d83e7ae2c7cbf))

## [1.2.0](https://github.com/graycoreio/github-actions-magento2/compare/v1.1.0...v1.2.0) (2022-10-11)


### Features

* add coding standard action ([#51](https://github.com/graycoreio/github-actions-magento2/issues/51)) ([2a102c2](https://github.com/graycoreio/github-actions-magento2/commit/2a102c253d319fc463b1006ea7cc020b2ffdcb6c))
* add support for v2.4.4-p2 and v2.4.5-p1 ([#69](https://github.com/graycoreio/github-actions-magento2/issues/69)) ([3e4d3c1](https://github.com/graycoreio/github-actions-magento2/commit/3e4d3c1645ad3ed8b2b0134f4c012335421c5fcb))
* allow using "next" version on supported version ([#58](https://github.com/graycoreio/github-actions-magento2/issues/58)) ([7431dcb](https://github.com/graycoreio/github-actions-magento2/commit/7431dcb7af723a6be20ef30db0f6978afacc572c))
* **integration:** fix integration tests for v2.4.0 ([#46](https://github.com/graycoreio/github-actions-magento2/issues/46)) ([b4e7831](https://github.com/graycoreio/github-actions-magento2/commit/b4e7831c93ad82caa0abe3bdce52e4af2eda333b))
* **supported-version:** package @actions/core:1.10.0 ([e4f0f85](https://github.com/graycoreio/github-actions-magento2/commit/e4f0f85e38ac6e342780d2bdaac28a19c1cab49d))


### Bug Fixes

* **supported-version:** pin-back MySQL to breaking change for tests ([#46](https://github.com/graycoreio/github-actions-magento2/issues/46)) ([4b9366f](https://github.com/graycoreio/github-actions-magento2/commit/4b9366fdf2ec72215c0e76dcabfe5e5bfee689de))

## [1.1.0](https://github.com/graycoreio/github-actions-magento2/compare/v1.0.0...v1.1.0) (2022-08-14)


### Features

* make cache key consistent (and configurable) ([#38](https://github.com/graycoreio/github-actions-magento2/issues/38)) ([cbbba62](https://github.com/graycoreio/github-actions-magento2/commit/cbbba628dd290c81ed4708d3d3bb87abadb0c7ce))
* **supported-version:** add all kind ([#36](https://github.com/graycoreio/github-actions-magento2/issues/36)) ([26c354d](https://github.com/graycoreio/github-actions-magento2/commit/26c354d8d4d1f7ce689f37236b7b0ee27b11221f))
* **supported-version:** add support for v2.4.5 ([#35](https://github.com/graycoreio/github-actions-magento2/issues/35)) ([affb1ce](https://github.com/graycoreio/github-actions-magento2/commit/affb1ce1f942799647f57eb6b1096bf0e4afd560))


### Bug Fixes

* **integration:** only run monolog fixup on v2.4.4 ([#37](https://github.com/graycoreio/github-actions-magento2/issues/37)) ([841670a](https://github.com/graycoreio/github-actions-magento2/commit/841670a97fccd29d52b760bf0989ac5bb224ba3d))

## 1.0.0 (2022-08-06)


### Features

* add Installation Test Action ([#1](https://github.com/graycoreio/github-actions-magento2/issues/1)) ([4bc0854](https://github.com/graycoreio/github-actions-magento2/commit/4bc0854cfcc6f527c678f8e712f79500524efde6))
* add integration test workflow ([#3](https://github.com/graycoreio/github-actions-magento2/issues/3)) ([d638c02](https://github.com/graycoreio/github-actions-magento2/commit/d638c02ecab005d2541d0480522d4c5e823156f2))
* add matrix to integration-test workflow ([#7](https://github.com/graycoreio/github-actions-magento2/issues/7)) ([fb1ac5f](https://github.com/graycoreio/github-actions-magento2/commit/fb1ac5f41aa183408aa32ec944536cf225831191))
* add runner version to supported version ([#7](https://github.com/graycoreio/github-actions-magento2/issues/7)) ([dd1a36b](https://github.com/graycoreio/github-actions-magento2/commit/dd1a36b2345cd9596b5d2688d5c6e1bc8725ffbd))
* add supported version matrix action ([#6](https://github.com/graycoreio/github-actions-magento2/issues/6)) ([6e81ef9](https://github.com/graycoreio/github-actions-magento2/commit/6e81ef96c7a0c8a1aa59554bf20ab202d7da4140))
* add unit test action ([#2](https://github.com/graycoreio/github-actions-magento2/issues/2)) ([72b1f25](https://github.com/graycoreio/github-actions-magento2/commit/72b1f25310b4918b4702526e2b45d5e99f063ebb))
* allow fail-fast as an input argument ([#25](https://github.com/graycoreio/github-actions-magento2/issues/25)) ([2405cd1](https://github.com/graycoreio/github-actions-magento2/commit/2405cd1db7ff70a00c2e1ce58a20d0834bb39f33))
* automatically allow the default Magento composer plugins ([#12](https://github.com/graycoreio/github-actions-magento2/issues/12)) ([d6e6688](https://github.com/graycoreio/github-actions-magento2/commit/d6e6688ead710b705198e7a7d1eda7004dc86070))
* install composer via shivammathur/setup-php github action ([#23](https://github.com/graycoreio/github-actions-magento2/issues/23)) ([49bbcc8](https://github.com/graycoreio/github-actions-magento2/commit/49bbcc89a7d7103fda34820ab165ec2cd1366123))
* **integration:** Install composer plugin for parallel downloads ([#24](https://github.com/graycoreio/github-actions-magento2/issues/24)) ([97b4223](https://github.com/graycoreio/github-actions-magento2/commit/97b4223c0c1f441b5567ca606bff84181218d03a))
* remove COMPOSER_AUTH requirement ([#18](https://github.com/graycoreio/github-actions-magento2/issues/18)) ([e92a242](https://github.com/graycoreio/github-actions-magento2/commit/e92a242f0af477623421949ade130ab316281142))
* **supported-version:** add user-defined kind ([#28](https://github.com/graycoreio/github-actions-magento2/issues/28)) ([664360e](https://github.com/graycoreio/github-actions-magento2/commit/664360ede2ef775a6e0c7876dd103e66a977c4eb))
* update actions/checkout to v3 ([#23](https://github.com/graycoreio/github-actions-magento2/issues/23)) ([8a209b9](https://github.com/graycoreio/github-actions-magento2/commit/8a209b982b5dbf22b6f620d9c6061577e29d0dcb))
* use Mage-OS by default ([#17](https://github.com/graycoreio/github-actions-magento2/issues/17)) ([d1cced8](https://github.com/graycoreio/github-actions-magento2/commit/d1cced897a3008e53b4e3b9827d9c9853d70cfa4))


### Bug Fixes

* **installation:** allow plugins in installation tests ([#14](https://github.com/graycoreio/github-actions-magento2/issues/14)) ([fcc0b85](https://github.com/graycoreio/github-actions-magento2/commit/fcc0b854448b5ca7de72000fce3f1f3a4266cd33))
* **integration:** force to explicitly older monolog versions ([#12](https://github.com/graycoreio/github-actions-magento2/issues/12)) ([#16](https://github.com/graycoreio/github-actions-magento2/issues/16)) ([e9ea198](https://github.com/graycoreio/github-actions-magento2/commit/e9ea198bbe945bac89f80b600804b0d481c88917))
* **supported-version:** matrix innaccessible outside of repo ([#8](https://github.com/graycoreio/github-actions-magento2/issues/8)) ([56cff9d](https://github.com/graycoreio/github-actions-magento2/commit/56cff9de0b3bb16e4d921bca6a69ea28eae237e2))
