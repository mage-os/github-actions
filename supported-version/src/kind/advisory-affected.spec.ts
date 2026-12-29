import { advisoryAffectedVersions, advisoryIgnoreIdsFor } from "./advisory-affected";
import { getUsableVersions } from "./get-usable";

const FLYSYSTEM_2 = 'PKSA-w9tt-7782-78jx';
const JWT_FRAMEWORK_3 = 'PKSA-nw7t-jkd4-nbqj PKSA-v91r-5yvq-6fb3';
const PREDIS_2 = 'PKSA-b567-hr8h-6y87 PKSA-f9j7-4qg7-xnh7 PKSA-hqv4-17sz-1xjt PKSA-9dc3-9gw5-3ypy PKSA-b9nx-czcm-7mvn';

describe('advisoryIgnoreIdsFor', () => {
    it('returns the flysystem and jwt-framework advisories for the 2.4.7-based mage-os releases', () => {
        expect(advisoryIgnoreIdsFor('mage-os/project-community-edition:1.0.2'))
            .toBe(`${FLYSYSTEM_2} ${JWT_FRAMEWORK_3}`);
    });

    it('returns the jwt-framework advisories for the 2.4.8-based mage-os releases', () => {
        expect(advisoryIgnoreIdsFor('mage-os/project-community-edition:2.3.0')).toBe(JWT_FRAMEWORK_3);
    });

    it('also returns the openai client advisory for the releases pinning module-automatic-translation 1.9.1', () => {
        expect(advisoryIgnoreIdsFor('mage-os/project-community-edition:2.0.0'))
            .toBe(`${JWT_FRAMEWORK_3} PKSA-vsw1-c3px-5pp8`);
        expect(advisoryIgnoreIdsFor('mage-os/project-community-edition:2.1.0'))
            .toBe(`${JWT_FRAMEWORK_3} PKSA-vsw1-c3px-5pp8`);
    });

    it('returns the predis advisories for the 2.4.9-based mage-os releases', () => {
        expect(advisoryIgnoreIdsFor('mage-os/project-community-edition:3.0.0')).toBe(PREDIS_2);
        expect(advisoryIgnoreIdsFor('mage-os/project-community-edition:4.1.0')).toBe(PREDIS_2);
    });

    it('returns an empty string for a version that is not listed', () => {
        expect(advisoryIgnoreIdsFor('mage-os/project-community-edition:1.0.1')).toBe('');
    });

    it('also ignores CosmicSting for magento 2.4.7, the version that advisory is about', () => {
        expect(advisoryIgnoreIdsFor('magento/project-community-edition:2.4.7'))
            .toBe(`PKSA-db8d-773v-rd1n ${FLYSYSTEM_2} ${JWT_FRAMEWORK_3}`);
    });

    it('returns the flysystem and jwt-framework advisories for the 2.4.7 patch releases', () => {
        expect(advisoryIgnoreIdsFor('magento/project-community-edition:2.4.7-p4'))
            .toBe(`${FLYSYSTEM_2} ${JWT_FRAMEWORK_3}`);
        expect(advisoryIgnoreIdsFor('magento/project-community-edition:2.4.7-p10'))
            .toBe(`${FLYSYSTEM_2} ${JWT_FRAMEWORK_3}`);
    });

    it('returns the jwt-framework advisories for the 2.4.8 releases', () => {
        expect(advisoryIgnoreIdsFor('magento/project-community-edition:2.4.8-p5')).toBe(JWT_FRAMEWORK_3);
    });

    it('returns the predis advisories for magento 2.4.9', () => {
        expect(advisoryIgnoreIdsFor('magento/project-community-edition:2.4.9')).toBe(PREDIS_2);
    });

    it('returns an empty string for an unknown version', () => {
        expect(advisoryIgnoreIdsFor('mage-os/project-community-edition:9.9.9')).toBe('');
    });
});

describe('advisoryAffectedVersions', () => {
    it('only lists versions that are in a usable matrix', () => {
        const usable = new Set([
            ...getUsableVersions('mage-os'),
            ...getUsableVersions('magento-open-source'),
        ]);
        expect(Object.keys(advisoryAffectedVersions).filter(version => !usable.has(version))).toEqual([]);
    });
});
