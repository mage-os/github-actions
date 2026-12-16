import { type Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { mailhogUrl, mailTo } from '../mailbox';
import { luma } from './luma';
import { awaitFormKey, fillAddressFields, selectRequiredOptions } from './support';

// The deepest path a storefront check can walk: catalog -> product -> cart ->
// shipping -> payment -> order. It touches the layered navigation, the price
// index, the quote, the shipping and payment method pools, the order
// placement and the private-content sections that Varnish punches holes for.
// If a release breaks any of those, this fails and the homepage check does not.
//
// It needs a salable product, which a bare setup:install does not have. See
// fixtures/mageos-e2e.xml.

type Shopper = { email: string; firstname: string; lastname: string };

// Made per attempt, not per file load. The confirmation step below finds the
// order's mail by this address, and a retry that reused the first attempt's
// address would find the first attempt's mail.
function newGuest(): Shopper {
    return {
        email: `mageos-e2e-guest-${Date.now()}@example.test`,
        firstname: 'Mage',
        lastname: 'Tester',
    };
}

async function fillShippingAddress(page: Page, shopper: Shopper) {
    const form = page.locator(luma.shippingForm);

    // The name is this spec's -- a guest's name is whatever they type -- and
    // the address is the suite's, shared with the account that
    // customer-checkout.spec.ts saves one on.
    await form.locator('input[name="firstname"]').fill(shopper.firstname);
    await form.locator('input[name="lastname"]').fill(shopper.lastname);
    await fillAddressFields(form);
}

test.describe('Guest checkout', () => {
    test('places an order as a guest', { tag: ['@checkout', '@guest'] }, async ({ page, request }) => {
        const shopper = newGuest();
        let incrementId = '';

        await test.step('a category in the main navigation lists products', async () => {
            await page.goto('/');

            const category = page.locator(luma.navCategory).first();
            await expect(category, 'the fixture categories should appear in the main navigation').toBeVisible();
            await category.click();

            await expect(page.locator('body')).toHaveClass(/catalog-category-view/);
            // Not toBeVisible on .first(): an empty category still renders the
            // listing wrapper, and a priced, indexed, in-stock product is the
            // thing being asserted.
            await expect(page.locator(luma.productItem).first()).toBeVisible();
        });

        await test.step('the product page offers the product for sale', async () => {
            await page.locator(luma.productItemLink).first().click();

            await expect(page.locator('body')).toHaveClass(/catalog-product-view/);
            await expect(page.locator('.page-title')).toBeVisible();
            // A price proves the price index ran. Out-of-stock or unindexed
            // products render a page but no add-to-cart button.
            await expect(page.locator(luma.productPrice).first()).toBeVisible();
            await expect(page.locator(luma.addToCart)).toBeEnabled();
        });

        await test.step('adding to the cart updates the minicart', async () => {
            await selectRequiredOptions(page);
            await awaitFormKey(page);
            await page.locator(luma.addToCart).click();

            // customer-data arrives over a separate /customer/section/load
            // request that Varnish must not have cached. A stale minicart here
            // is a real bug, so assert the counter, not just the message.
            await expect(page.locator(luma.cartSuccess)).toContainText('to your shopping cart');
            await expect(page.locator(luma.minicartCounter)).toHaveText('1');
        });

        await test.step('the cart holds the line item', async () => {
            await page.goto('/checkout/cart/');

            await expect(page.locator('body')).toHaveClass(/checkout-cart-index/);
            await expect(page.locator(luma.cartItemName)).toHaveCount(1);
            await expect(page.locator(luma.proceedToCheckout)).toBeEnabled();
        });

        await test.step('the shipping step accepts a guest address and a rate', async () => {
            await page.locator(luma.proceedToCheckout).click();

            await expect(page.locator(luma.checkoutEmail)).toBeVisible();
            await page.locator(luma.checkoutEmail).fill(shopper.email);
            await fillShippingAddress(page, shopper);

            // The rate pool is requested from the server once the address is
            // complete. No rate means no checkout, which is a release blocker.
            const flatRate = page.locator(luma.shippingMethod);
            await expect(flatRate, 'Flat Rate should be offered for the shipping address').toBeVisible();
            await flatRate.check();

            await page.locator(luma.nextButton).click();
        });

        await test.step('the payment step places the order', async () => {
            await expect(page.locator(luma.paymentSection)).toBeVisible();

            // Check / Money order is active by default and is the only method
            // on a store with no gateway credentials, so it is already
            // selected. Assert rather than click, so a store that offers
            // nothing fails here instead of timing out on Place Order.
            const checkmo = page.locator('input[value="checkmo"]');
            await expect(checkmo, 'Check / Money order should be available').toBeChecked();

            await page.locator(luma.placeOrder).click();
        });

        await test.step('the order is confirmed with an increment id', async () => {
            await expect(page).toHaveURL(/checkout\/onepage\/success/);
            // The confirmation copy is in the page heading; the increment id is
            // in the block below it.
            await expect(page.locator(luma.successPageTitle)).toContainText('Thank you for your purchase');
            await expect(page.locator(luma.successBlock)).toBeVisible();

            // An increment id proves the order was persisted, not just that a
            // success page rendered. Matched as a pattern rather than through
            // a selector: success.phtml wraps the id in a.order-number only
            // when the viewer can open the order, so a guest gets a bare
            // <span>. Digits also keep this assertion locale-independent.
            await expect(page.locator(luma.successBlock)).toContainText(/\d{9}/);
            incrementId = (await page.locator(luma.successBlock).innerText()).match(/\d{9}/)?.[0] ?? '';
        });

        // The last thing an order does, and the only one a shopper is told
        // about after leaving the page: OrderSender renders the
        // sales_email_order_template and hands it to the mail transport in
        // the request that placed the order (sales_email/general/async_sending
        // ships 0). That covers the template engine, which renders the totals
        // and the items block a second time, away from the page, and
        // Magento_Email's Transport on its default sendmail branch. Not its
        // smtp branch: that is a store setting this gate leaves at default.
        await test.step('the shopper is emailed an order confirmation', async () => {
            if (!mailhogUrl) {
                test.info().annotations.push({
                    type: 'not checked',
                    description: 'E2E_MAILHOG_URL is not set, so the order confirmation email was not read.',
                });
                return;
            }

            const mail = await mailTo(request, shopper.email);

            // Exactly one. Two would mean the order was sent twice -- an
            // observer and a plugin both firing, say -- which a shopper sees
            // and a merchant gets complaints about.
            expect(mail, `one order confirmation should go to ${shopper.email}`).toHaveLength(1);
            const [confirmation] = mail;

            // The shipped template's subject is "Your %store_name order
            // confirmation"; matched on the part that holds for any store name.
            expect(confirmation.subject).toMatch(/order confirmation/i);
            expect(
                confirmation.body,
                'the email should name the order the success page did',
            ).toContain(incrementId);
        });
    });
});
