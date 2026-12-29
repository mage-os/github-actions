/**
 * Security advisories to ignore when installing a given released version.
 *
 * Composer 2.9+ drops advisory-affected packages from the solver pool, so a frozen release
 * becomes uninstallable as advisories accumulate against dependencies it pinned and can never
 * update. Listing the advisory here lets that one install proceed.
 *
 * Only the listed advisory IDs are ignored, so a version stays covered against every other
 * advisory, and a version absent from this map is not exempted at all. A new advisory against
 * any release therefore still surfaces as a failed install rather than passing silently.
 */
// league/flysystem ^2.4: the whole 2.4.0-2.5.0 range is affected, and the 2.4.7-based releases
// cannot move to flysystem 3.x, so the pool for that requirement is empty.
const FLYSYSTEM_2 = ['PKSA-w9tt-7782-78jx'];

// web-token/jwt-framework ^3.4: two advisories cover the whole 3.x line (<4.2.9 and <4.2.10).
// Only these two are listed. The other jwt-framework advisories are fixed in 3.4.13, which
// these releases still resolve to, so they stay blocked.
const JWT_FRAMEWORK_3 = ['PKSA-nw7t-jkd4-nbqj', 'PKSA-v91r-5yvq-6fb3'];

// predis/predis ^2.0: every 2.x release is affected. The first release clear of all five
// advisories is 3.9.0, outside the constraint these releases pinned.
const PREDIS_2 = [
    'PKSA-b567-hr8h-6y87',
    'PKSA-f9j7-4qg7-xnh7',
    'PKSA-hqv4-17sz-1xjt',
    'PKSA-9dc3-9gw5-3ypy',
    'PKSA-b9nx-czcm-7mvn',
];

// openai-php/client ^0.10.3: affected up to 0.21.0. module-automatic-translation 1.9.1, which
// these releases pin exactly, cannot move past 0.10.x.
const OPENAI_CLIENT_0_10 = ['PKSA-vsw1-c3px-5pp8'];

// magento/product-community-edition >=2.4.7,<2.4.7-p1 (CVE-2024-34102, "CosmicSting"). 2.4.7 is
// meant to be that version, so nothing but ignoring the advisory lets it install.
const COSMIC_STING = ['PKSA-db8d-773v-rd1n'];

const forVersions = (project: string, versions: string[], ids: string[]): Record<string, string[]> =>
    Object.fromEntries(versions.map(version => [`${project}:${version}`, ids]));

const MAGE_OS = 'mage-os/project-community-edition';
const MAGENTO = 'magento/project-community-edition';

export const advisoryAffectedVersions: Record<string, string[]> = {
    ...forVersions(MAGE_OS, ['1.0.2', '1.0.3', '1.0.4', '1.0.5', '1.0.6'], [...FLYSYSTEM_2, ...JWT_FRAMEWORK_3]),
    ...forVersions(MAGE_OS, ['1.1.0', '1.1.1', '1.2.0', '1.3.0', '1.3.1', '2.2.0', '2.2.2', '2.3.0'], JWT_FRAMEWORK_3),
    ...forVersions(MAGE_OS, ['2.0.0', '2.1.0'], [...JWT_FRAMEWORK_3, ...OPENAI_CLIENT_0_10]),
    ...forVersions(MAGE_OS, ['3.0.0', '3.1.0', '3.2.0', '3.3.0', '3.4.0', '3.5.0', '3.6.0', '4.0.0', '4.1.0'], PREDIS_2),

    ...forVersions(MAGENTO, ['2.4.7'], [...COSMIC_STING, ...FLYSYSTEM_2, ...JWT_FRAMEWORK_3]),
    ...forVersions(MAGENTO, ['2.4.7-p1', '2.4.7-p2', '2.4.7-p3', '2.4.7-p4', '2.4.7-p5', '2.4.7-p6', '2.4.7-p7', '2.4.7-p8', '2.4.7-p9', '2.4.7-p10'], [...FLYSYSTEM_2, ...JWT_FRAMEWORK_3]),
    ...forVersions(MAGENTO, ['2.4.8', '2.4.8-p1', '2.4.8-p2', '2.4.8-p3', '2.4.8-p4', '2.4.8-p5'], JWT_FRAMEWORK_3),
    ...forVersions(MAGENTO, ['2.4.9'], PREDIS_2),
};

/**
 * The advisory IDs for a version as a single space separated string, which is the form the
 * matrix carries into the workflow and `composer config` takes as repeated argument values.
 */
export const advisoryIgnoreIdsFor = (version: string): string =>
    (advisoryAffectedVersions[version] ?? []).join(' ');
