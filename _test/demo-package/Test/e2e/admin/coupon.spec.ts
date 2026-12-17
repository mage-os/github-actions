import { type APIRequestContext, type Page } from '@playwright/test';
import { expect, test } from '../fixtures';
import { luma } from '../storefront/luma';
import { asShopper, awaitFormKey, fillAddressFields, parseMoney, selectRequiredOptions } from '../storefront/support';
import { admin } from './support';

/**
 * A coupon, from the rule that makes it to the order that uses it.
 *
 * The rule is made through the REST API rather than the admin form, and that
 * is the point rather than a shortcut. Integrations -- ERPs, marketing tools,
 * anything that hands out codes -- make rules this way, and the API has its
 * own conversion layer between what it is sent and what is saved:
 * Magento_SalesRule's Converter\ToModel. Mage-OS 4.2.0 fixed one such
 * conversion (mageos-magento2#500): the free shipping constants
 * RuleInterface defines, like MATCHING_ITEMS_ONLY, were accepted with an
 * HTTP 200 and saved as "no free shipping". So this rule asks for free
 * shipping by its constant, checks what was stored, and then checks the cart
 * actually ships for free -- which is what a merchant would have noticed.
 *
 * MATCHING_ITEMS_ONLY rather than FREE_WITH_MATCHING_ITEMS, and that is
 * measured, not preferred. The latter frees the shipment as a whole: it sets
 * the address's free_shipping flag and leaves the items' alone. Flat Rate
 * counts free items and nothing else -- upstream removed its address check on
 * purpose in MAGETWO-63844 -- so on a stock store, where the Free Shipping
 * carrier that does read the address flag is disabled, a whole-shipment rule
 * leaves Flat Rate at full price. Probed on 4.2.0: whole-shipment, address
 * flag 1, items false, Flat Rate $5; matching items, items true, $0.
 *
 * It lives with the admin specs because it needs the admin's credentials, and
 * the admin project is the one a storefront-only run of this suite skips. The
 * shopping half runs as a visitor (asShopper).
 *
 * Every amount is checked against another amount the store rendered, never a
 * literal: the discount is 10% of whatever the cart's subtotal turned out to
 * be.
 */

const discountPercent = 10;

/** An admin bearer token, the way an integration gets one. */
async function adminToken(request: APIRequestContext): Promise<string> {
    const response = await request.post('/rest/V1/integration/admin/token', {
        data: { username: admin.user, password: admin.password },
    });
    expect(response.status(), `the admin token endpoint should accept the admin: ${await response.text()}`).toBe(200);

    return (await response.json()) as string;
}

/**
 * Opens Apply Discount Code, which arrives closed on every load of the cart.
 *
 * A click before mage/collapsible has bound the title does nothing, and the
 * input then never shows. So this waits for the widget to stamp aria-expanded
 * on the title first, and clicks only if it says closed.
 */
async function openCouponForm(page: Page): Promise<void> {
    const toggle = page.locator(luma.couponToggle);
    await expect(toggle, 'the discount form should initialise').toHaveAttribute('aria-expanded', /true|false/);
    if ((await toggle.getAttribute('aria-expanded')) !== 'true') {
        await toggle.click();
    }
    await expect(page.locator(luma.couponInput)).toBeVisible();
}

/** The checkout's shipping step, filled in as a guest. */
async function fillGuestShipping(page: Page, email: string): Promise<void> {
    await expect(page.locator(luma.checkoutEmail)).toBeVisible();
    await page.locator(luma.checkoutEmail).fill(email);

    const form = page.locator(luma.shippingForm);
    await form.locator('input[name="firstname"]').fill('Mage');
    await form.locator('input[name="lastname"]').fill('Coupon');
    await fillAddressFields(form);
}

test.describe('Coupons', () => {
    test('@admin a coupon made through the API discounts the cart and ships it free', { tag: ['@checkout', '@coupon', '@api'] }, async ({ page, request }) => {
        // Per attempt: a retry must not find the first attempt's coupon.
        const stamp = Date.now();
        const code = `MAGEOS-E2E-${stamp}`;
        const email = `mageos-e2e-coupon-${stamp}@example.test`;

        await test.step('the API makes a rule with free shipping and a coupon code', async () => {
            const headers = { Authorization: `Bearer ${await adminToken(request)}` };

            const created = await request.post('/rest/V1/salesRules', {
                headers,
                data: {
                    rule: {
                        name: `Mage-OS e2e ${code}`,
                        is_active: true,
                        // The base website and the four groups a stock store
                        // ships: NOT LOGGED IN, General, Wholesale, Retailer.
                        website_ids: [1],
                        customer_group_ids: [0, 1, 2, 3],
                        coupon_type: 'SPECIFIC_COUPON',
                        simple_action: 'by_percent',
                        discount_amount: discountPercent,
                        // The constant, not the number it is stored as. Before
                        // #500 this saved as 0.
                        simple_free_shipping: 'MATCHING_ITEMS_ONLY',
                        stop_rules_processing: false,
                    },
                },
            });
            expect(created.status(), `the rule should be created: ${await created.text()}`).toBe(200);
            const ruleId = (await created.json()).rule_id as number;

            // What was stored, read back the way an integration would. The
            // API answered 200 before the fix too, so the answer to the POST
            // proves nothing; 1 is OfflineShipping's FREE_SHIPPING_ITEM.
            const stored = await request.get(`/rest/V1/salesRules/${ruleId}`, { headers });
            expect(stored.status()).toBe(200);
            expect(
                String((await stored.json()).simple_free_shipping),
                'MATCHING_ITEMS_ONLY should be stored as free shipping for matching items (1)',
            ).toBe('1');

            const coupon = await request.post('/rest/V1/coupons', {
                headers,
                data: { coupon: { rule_id: ruleId, code, type: 0, is_primary: true } },
            });
            expect(coupon.status(), `the coupon should be created: ${await coupon.text()}`).toBe(200);
        });

        let subtotal = 0;

        await test.step('a visitor puts a product in the cart and is quoted shipping', async () => {
            await asShopper(page);
            await page.goto('/');

            const category = page.locator(luma.navCategory).first();
            await expect(category).toBeVisible();
            await category.click();
            await page.locator(luma.productList).locator(luma.productItemLink).first().click();
            await expect(page.locator('body')).toHaveClass(/catalog-product-view/);

            await selectRequiredOptions(page);
            await awaitFormKey(page);
            await page.locator(luma.addToCart).click();
            await expect(page.locator(luma.cartSuccess)).toContainText('to your shopping cart');

            await page.goto('/checkout/cart/');
            await expect(page.locator(luma.cartItem)).toHaveCount(1);

            subtotal = parseMoney(await page.locator(luma.cartSubtotal).first().innerText());
            expect(subtotal, 'the cart should have a subtotal').toBeGreaterThan(0);

            // Free shipping is only an assertion if shipping cost something
            // without it.
            await expect
                .poll(async () => parseMoney(await page.locator(luma.cartShipping).first().innerText()), {
                    message: 'Flat Rate should charge for shipping before the coupon',
                })
                .toBeGreaterThan(0);
            await expect(page.locator(luma.cartDiscount)).toHaveCount(0);
        });

        await test.step('a code nobody issued is refused', async () => {
            // The control. A cart that accepted any code would satisfy every
            // assertion in the next step.
            const bogus = `NOT-${code}`;
            await openCouponForm(page);
            await page.locator(luma.couponInput).fill(bogus);
            await awaitFormKey(page);
            await page.locator(luma.couponApply).click();

            await expect(page.locator(luma.errorMessage)).toContainText(`The coupon code "${bogus}" is not valid.`);
            await expect(page.locator(luma.cartDiscount)).toHaveCount(0);
        });

        await test.step('the issued code takes 10% off and the shipping', async () => {
            await openCouponForm(page);
            await page.locator(luma.couponInput).fill(code);
            await awaitFormKey(page);
            await page.locator(luma.couponApply).click();

            await expect(page.locator(luma.successMessage)).toContainText(`You used coupon code "${code}".`);

            // The totals are drawn by Knockout after the shipping estimate
            // comes back, so each is polled rather than read once.
            await expect
                .poll(async () => parseMoney(await page.locator(luma.cartDiscount).first().innerText()), {
                    message: `the discount should be ${discountPercent}% of the ${subtotal} subtotal`,
                })
                .toBeCloseTo(-(subtotal * discountPercent) / 100, 1);
            await expect
                .poll(async () => parseMoney(await page.locator(luma.cartShipping).first().innerText()), {
                    message: 'the coupon should make shipping free',
                })
                .toBe(0);

            const discount = parseMoney(await page.locator(luma.cartDiscount).first().innerText());
            const grandTotal = parseMoney(await page.locator(luma.cartGrandTotal).first().innerText());
            expect(grandTotal, 'the order total should be the subtotal less the discount').toBeCloseTo(
                subtotal + discount,
                2,
            );
        });

        await test.step('checkout keeps the discount and the free shipping', async () => {
            await page.locator(luma.proceedToCheckout).click();
            await fillGuestShipping(page, email);

            const flatRate = page.locator(luma.shippingMethodRow).filter({ has: page.locator(luma.shippingMethod) });
            await expect(flatRate, 'Flat Rate should still be offered').toBeVisible();
            await expect
                .poll(async () => parseMoney(await flatRate.locator('.price').first().innerText()), {
                    message: 'Flat Rate should cost nothing with the coupon applied',
                })
                .toBe(0);
            await page.locator(luma.shippingMethod).check();
            await page.locator(luma.nextButton).click();

            await expect(page.locator(luma.paymentSection)).toBeVisible();
            await expect(page.locator(luma.summaryDiscount)).toBeVisible();
            expect(
                parseMoney(await page.locator(luma.summaryShipping).first().innerText()),
                'the order summary should charge nothing for shipping',
            ).toBe(0);
            const discount = parseMoney(await page.locator(luma.summaryDiscount).innerText());
            expect(discount, 'the order summary should carry the cart discount').toBeCloseTo(
                -(subtotal * discountPercent) / 100,
                1,
            );
            const grandTotal = parseMoney(await page.locator(luma.summaryGrandTotal).innerText());
            expect(grandTotal, 'the order total should be the subtotal less the discount').toBeCloseTo(
                subtotal + discount,
                2,
            );

            await expect(page.locator('input[value="checkmo"]')).toBeChecked();
            await page.locator(luma.placeOrder).click();

            await expect(page).toHaveURL(/checkout\/onepage\/success/);
            await expect(page.locator(luma.successBlock)).toContainText(/\d{9}/);
        });
    });
});
