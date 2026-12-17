import { type Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { categoryUrlSuffix, luma, productUrlSuffix } from './luma';

/**
 * The category page, which every other storefront spec walks through and none
 * of them looks at.
 *
 * Guest checkout clicks a category on its way to a product, and that is all a
 * category page is to it: something with a product link on it. But the page
 * is also where most of a store's catalog queries happen. Its filters are
 * OpenSearch aggregations, its sort order is an OpenSearch sort, its toolbar
 * is a JS widget that rewrites the url, and every one of its urls is a
 * rewrite. A release can break any of those and still let a shopper click
 * the first product, which is the only thing this suite asked of it until
 * now.
 *
 * What the fixture profile gives a category (see fixtures/mageos-e2e.xml): two
 * categories splitting 20 simple products and one configurable, anchor,
 * sorted by name -- and, set by CategoriesFixture, sortable by name *only*,
 * so a price sort is not on offer and this spec sorts by name. Prices come
 * from PriceProvider, which seeds by product index and returns 1, 5, 9.99 or
 * something up to 1000, so the price filter has more than one range to
 * offer.
 *
 * As everywhere in this suite, nothing is compared against a number or a name
 * written here. Counts are compared against the counts the store printed,
 * orders against the order the store gave the other way round.
 */

/** Opens the first category in the main navigation, the way a shopper would. */
async function openFirstCategory(page: Page): Promise<void> {
    await page.goto('/');

    const category = page.locator(luma.navCategory).first();
    await expect(category, 'the fixture categories should appear in the main navigation').toBeVisible();
    await category.click();

    await expect(page.locator('body')).toHaveClass(/catalog-category-view/);
}

/**
 * How many products the listing says it has, from the toolbar: the "10" in
 * "10 Items", or in "Items 1-5 of 10".
 *
 * The toolbar renders above and below the listing, so the first is read.
 * Polled, because after a filter or a page change the listing is a new
 * navigation and the old count is on screen until it lands.
 */
async function listedTotal(page: Page): Promise<number> {
    const numbers = page.locator(luma.searchResultsCount).first().locator(luma.toolbarNumber);
    await expect(numbers.first(), 'the toolbar should say how many products are listed').toBeVisible();

    return Number.parseInt((await numbers.last().innerText()).trim(), 10);
}

/**
 * Waits until both toolbars are driven by productListToolbarForm.
 *
 * The view-mode link, the limiter and the sort direction do nothing on their
 * own: the link is href="#", the selects are bare. The widget that turns a
 * change into a navigation arrives through data-mage-init after requirejs has
 * loaded it. Measured in CI: a limiter changed 200ms after the list view
 * loaded was ignored outright -- no request, no error, the url unchanged --
 * which reads as a broken toolbar when it is a test racing the page. A
 * shopper is never that fast.
 */
async function toolbarReady(page: Page): Promise<void> {
    await page.waitForFunction(
        () => {
            const amd = (window as unknown as { require?: { defined?: (id: string) => boolean; (id: string): unknown } })
                .require;
            if (!amd?.defined?.('jquery')) return false;
            const $ = amd('jquery') as (el: Element) => { data: (key: string) => unknown };
            const toolbars = Array.from(document.querySelectorAll('.toolbar.toolbar-products'));
            return (
                toolbars.length > 0 &&
                toolbars.every((el) => Boolean($(el).data('mage-productListToolbarForm') ?? $(el).data('mageProductListToolbarForm')))
            );
        },
        undefined,
        { timeout: 20_000 },
    );
}

/** The names of the products on the current page of the listing, in order. */
async function listedNames(page: Page): Promise<string[]> {
    const links = page.locator(luma.productList).locator(luma.productItemLink);
    await expect(links.first(), 'the listing should not be empty').toBeVisible();

    return (await links.allInnerTexts()).map((name) => name.trim());
}

test.describe('Category browsing', () => {
    test('narrows a category with the price filter and widens it again', { tag: ['@catalog', '@layered-navigation'] }, async ({ page }) => {
        let unfiltered = 0;
        let expected = 0;
        let from = 0;
        let to = Number.POSITIVE_INFINITY;

        await test.step('the category offers a price filter that splits it', async () => {
            await openFirstCategory(page);
            unfiltered = await listedTotal(page);

            const priceFilter = page.locator(luma.filterOption).filter({
                has: page.locator(luma.filterOptionTitle, { hasText: /^\s*Price\s*$/ }),
            });
            await expect(
                priceFilter,
                'layered navigation should offer a Price filter for a category of differently priced products',
            ).toHaveCount(1);

            // The filter list is an accordion, and whether a filter starts
            // open is the theme's choice. So wait for mage/collapsible to
            // take the title over -- it stamps aria-expanded on it -- and
            // open it only if it is shut. Reading visibility before that is
            // a race: the widget can close a filter after it was seen open.
            const title = priceFilter.locator(luma.filterOptionTitle);
            await expect(title, 'the filter accordion should initialise').toHaveAttribute('aria-expanded', /true|false/);
            if ((await title.getAttribute('aria-expanded')) !== 'true') {
                await title.click();
            }
            const links = priceFilter.locator(luma.filterOptionLink);
            await expect(links.first()).toBeVisible();

            // The first range that leaves something out. A range holding the
            // whole category would pass every assertion below by filtering
            // nothing at all.
            const counts = await links.locator(luma.filterOptionCount).allInnerTexts();
            const index = counts
                .map((text) => Number.parseInt(text, 10))
                .findIndex((count) => count > 0 && count < unfiltered);
            expect(
                index,
                `one price range should hold some but not all of the ${unfiltered} products (counts: ${counts.join(', ')})`,
            ).toBeGreaterThanOrEqual(0);

            const link = links.nth(index);
            expected = Number.parseInt(counts[index], 10);

            // The range is in the link, as price=from-to, with the upper bound
            // left empty on the last range. Read from the href rather than
            // from the label, which is formatted money.
            const range = new URL((await link.getAttribute('href')) ?? '', page.url()).searchParams.get('price') ?? '';
            const [low, high] = range.split('-');
            from = Number.parseFloat(low);
            to = high ? Number.parseFloat(high) : Number.POSITIVE_INFINITY;
            expect(Number.isNaN(from), `the filter link should carry a price range, not "${range}"`).toBe(false);

            await link.click();
        });

        await test.step('the listing holds exactly what the filter promised', async () => {
            await expect(page).toHaveURL(/[?&]price=/);
            await expect(page.locator('body')).toHaveClass(/catalog-category-view/);

            // The count printed beside the link came from one aggregation and
            // the listing from another query. Agreeing is the assertion.
            expect(await listedTotal(page), 'the listing should hold as many products as the filter said').toBe(expected);
            await expect(
                page.locator(luma.filterCurrentLabel),
                'the applied filter should be listed as applied',
            ).toHaveText([/Price/]);

            // Magento's ranges include their lower bound and exclude their
            // upper one -- "$0.00 - $99.99" is price=0-100.
            const amounts = await page
                .locator(luma.productList)
                .locator(luma.productItemPriceAmount)
                .evaluateAll((nodes) => nodes.map((node) => Number(node.getAttribute('data-price-amount'))));
            expect(amounts.length, 'the filtered listing should render prices').toBeGreaterThan(0);
            for (const amount of amounts) {
                expect(amount, `every listed price should be in [${from}, ${to})`).toBeGreaterThanOrEqual(from);
                expect(amount, `every listed price should be in [${from}, ${to})`).toBeLessThan(to);
            }
        });

        await test.step('removing the filter brings the whole category back', async () => {
            await page.locator(luma.filterCurrentRemove).first().click();

            await expect(page).not.toHaveURL(/[?&]price=/);
            await expect(page.locator(luma.filterCurrentLabel)).toHaveCount(0);
            expect(await listedTotal(page), 'the unfiltered category should list what it did before').toBe(unfiltered);
        });
    });

    test('sorts a category by name both ways', { tag: ['@catalog', '@sorting'] }, async ({ page }) => {
        let ascending: string[] = [];

        await test.step('the category lists its products in ascending name order', async () => {
            await openFirstCategory(page);

            // Every product on one page. A sort is only checkable over the
            // whole set: page one ascending and page one descending are not
            // each other's reverse when there is a page two.
            const total = await listedTotal(page);
            const url = new URL(page.url());
            url.searchParams.set('product_list_limit', '36');
            await page.goto(url.toString());
            expect(total, 'the category should fit on one page of 36').toBeLessThanOrEqual(36);

            await expect(page.locator(luma.sorterOptions), 'the category should be sorted by name').toHaveValue('name');
            ascending = await listedNames(page);
            expect(ascending, 'the whole category should be listed on one page').toHaveLength(total);
            expect(new Set(ascending).size, 'a sort needs distinct names to be checkable').toBe(ascending.length);

            // Case-insensitive, as a catalog sort is: "Configurable Product 1"
            // sorts among the lower-case "product_dynamic_*" by its letters,
            // not ahead of all of them by its capital.
            const sorted = [...ascending].sort((a, b) => {
                const left = a.toLowerCase();
                const right = b.toLowerCase();
                return left < right ? -1 : left > right ? 1 : 0;
            });
            expect(ascending, 'the listing should be in ascending name order').toEqual(sorted);
        });

        await test.step('the direction switch reverses it', async () => {
            await toolbarReady(page);
            await page.locator(luma.sorterDirection).click();

            await expect(page).toHaveURL(/[?&]product_list_dir=desc/);
            await expect
                .poll(() => listedNames(page), { message: 'descending should be ascending reversed' })
                .toEqual([...ascending].reverse());
        });
    });

    test('pages through a category without repeating a product', { tag: ['@catalog', '@pagination'] }, async ({ page }) => {
        const pageSize = 5;
        let total = 0;
        let firstPage: string[] = [];

        await test.step(`the list view shows ${pageSize} products a page`, async () => {
            await openFirstCategory(page);
            total = await listedTotal(page);
            expect(total, `the category needs more than ${pageSize} products to have a second page`).toBeGreaterThan(pageSize);

            // Through the toolbar's own controls rather than by writing the
            // query string: they are a JS widget (productListToolbarForm)
            // that builds the url, and a release that breaks it leaves a
            // category stuck on its first view with no error anywhere.
            await toolbarReady(page);
            await page.locator(luma.modeList).click();
            await expect(page).toHaveURL(/[?&]product_list_mode=list/);
            await toolbarReady(page);

            // 5 is the smallest of the list view's stock page sizes
            // (catalog/frontend/list_per_page_values).
            await page.locator(luma.limiter).selectOption(String(pageSize));
            await expect(page).toHaveURL(new RegExp(`[?&]product_list_limit=${pageSize}`));

            firstPage = await listedNames(page);
            expect(firstPage, `page one should hold ${pageSize} products`).toHaveLength(pageSize);
        });

        await test.step('page two holds the next products, none of them from page one', async () => {
            await page.locator(luma.pagerNext).click();
            await expect(page).toHaveURL(/[?&]p=2/);

            // The toolbar's own account of which slice this is.
            await expect(page.locator(luma.searchResultsCount).first()).toContainText(
                `Items ${pageSize + 1}-${Math.min(2 * pageSize, total)} of ${total}`,
            );

            // The failure this is here for: a full-page cache that keys a
            // category on its path and not its query serves page one again,
            // which renders perfectly and repeats every product.
            const secondPage = await listedNames(page);
            expect(secondPage, 'page two should hold the rest of the next slice').toHaveLength(
                Math.min(pageSize, total - pageSize),
            );
            expect(
                secondPage.filter((name) => firstPage.includes(name)),
                'no product should be on both pages',
            ).toEqual([]);
        });
    });

    test('serves categories and products at their search-friendly urls', { tag: ['@catalog', '@url-rewrites'] }, async ({ page }) => {
        // The rewrites a release has to carry over. Without them Magento
        // still links to catalog/category/view/id/N and the store works --
        // for the links it renders itself. Every bookmark, search result and
        // ad pointing at the old urls 404s. So this asserts the shape of the
        // links, and then that the links resolve without a redirect.
        let productHref = '';
        let productName = '';

        await test.step('the navigation links a category by its url key', async () => {
            await page.goto('/');

            const category = page.locator(luma.navCategory).first();
            await expect(category).toBeVisible();
            const name = (await category.innerText()).trim();
            const href = (await category.getAttribute('href')) ?? '';

            expect(href, 'the category link should not be the raw controller route').not.toMatch(/catalog\/category\/view/);
            expect(href, `the category link should end in ${categoryUrlSuffix}`).toMatch(
                new RegExp(`\\${categoryUrlSuffix}$`),
            );

            const response = await page.goto(href);
            expect(response?.status(), `${href} should be served`).toBe(200);
            expect(response?.request().redirectedFrom()?.url(), `${href} should not redirect`).toBeUndefined();
            await expect(page.locator('body')).toHaveClass(/catalog-category-view/);
            await expect(page.locator(luma.pageTitle)).toHaveText(name);

            const link = page.locator(luma.productList).locator(luma.productItemLink).first();
            await expect(link).toBeVisible();
            productName = (await link.innerText()).trim();
            productHref = (await link.getAttribute('href')) ?? '';
        });

        await test.step('the listing links a product by its url key', async () => {
            expect(productHref, 'the product link should not be the raw controller route').not.toMatch(
                /catalog\/product\/view/,
            );
            expect(productHref, `the product link should end in ${productUrlSuffix}`).toMatch(
                new RegExp(`\\${productUrlSuffix}$`),
            );

            const response = await page.goto(productHref);
            expect(response?.status(), `${productHref} should be served`).toBe(200);
            expect(response?.request().redirectedFrom()?.url(), `${productHref} should not redirect`).toBeUndefined();
            await expect(page.locator('body')).toHaveClass(/catalog-product-view/);
            await expect(page.locator(luma.pageTitle), 'the url should lead to the product it was the link of').toHaveText(
                productName,
            );
        });
    });
});
