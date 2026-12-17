/**
 * Every storefront selector the suite uses, in one place.
 *
 * All of these are Luma's. Keeping them here is what makes a Hyva variant of
 * this suite a copy of this file with a different map, rather than a rewrite
 * of the specs -- and it means a spec that creates a product in the admin and
 * one that buys a fixture product agree on what a product page looks like.
 */
export const luma = {
    navCategory: '.navigation li.level0 > a',
    // The category/search listing wrapper. Scoping to it matters: Luma's
    // sidebar blocks render product items too, so an unscoped product-item
    // count on a category page counts things that are not in the category.
    productList: '.products.wrapper',
    productItem: '.product-item-info',
    productItemLink: 'a.product-item-link',
    pageTitle: '.page-title',
    productPrice: '.product-info-main .price',
    // The sku Luma prints under the product's details. On a configurable this
    // is the parent's sku and it stays that way -- measured on Mage-OS 4.0.0,
    // the displayed value does not change when an option is chosen, while the
    // order line that follows carries the *child* sku. So a spec asserts that
    // a sku is rendered, and uses the product name when it needs to recognise
    // the same product on another page.
    productSku: '.product.attribute.sku .value',

    // Quick search, as Luma renders it in the header. Typing into it fires no
    // XHR on a default store -- measured: only Magento_Search/js/form-mini.js
    // loads -- so a search spec has no suggest request to wait for.
    searchInput: '#search',
    // The results count, as the toolbar renders it ("1 Item", "Items 1-12 of
    // 41"). One toolbar renders on a single page of results and two when
    // there is a second page, so this is read through .first().
    searchResultsCount: '.toolbar-amount',
    // The empty-result message. On a no-results page .products.wrapper is not
    // rendered at all, which is why the result count is read through it:
    // unscoped, .product-item-info matches 2 elements for one result and 1
    // element for none.
    searchNoResults: '.message.notice',
    // The numbers inside the results count: one for "10 Items", three for
    // "Items 1-5 of 10". The total is always the last.
    toolbarNumber: '.toolbar-number',
    // A listed product's price, as a number rather than as text. Every price
    // box carries the amount it rendered in data-price-amount, which spares a
    // spec parsing currency; finalPrice is the one a shopper pays.
    productItemPriceAmount: '[data-price-type="finalPrice"][data-price-amount]',

    // Layered navigation, the filter sidebar of a category page. Each filter
    // is a collapsible title over a list of links, and the title is the only
    // thing that names it, so a spec finds a filter by its title's text.
    filterOption: '#layered-filter-block .filter-options-item',
    filterOptionTitle: '.filter-options-title',
    filterOptionLink: '.filter-options-content a',
    // The count Luma prints after each filter value: "5" followed by a
    // visually hidden "items".
    filterOptionCount: '.count',
    // The filters already applied, each with its own remove link.
    filterCurrentLabel: '.filter-current .item .filter-label',
    filterCurrentRemove: '.filter-current .item .action.remove',

    // The toolbar renders twice on a category page, above and below the
    // listing, and Luma hides different parts of each with CSS: the sorter
    // and the view modes above, the pager and the limiter below. Every one of
    // these therefore resolves to two elements, one of them hidden, and is
    // used through :visible.
    sorterOptions: 'select.sorter-options:visible',
    sorterDirection: 'a.sorter-action:visible',
    modeList: 'a.mode-list:visible',
    limiter: 'select.limiter-options:visible',
    pagerNext: '.pages a.action.next:visible',
    // Luma's availability block. `.available` is the in-stock variant -- the
    // out-of-stock one is `.unavailable` -- so the selector matching at all
    // is the assertion, and a product the price index has not reached renders
    // neither.
    productStock: '.stock.available',
    productQty: '#qty',
    addToCart: '#product-addtocart-button',
    swatchGroup: '.swatch-attribute',
    swatchOption: '.swatch-option:not(.disabled)',
    optionSelect: 'select.super-attribute-select',
    cartSuccess: '.message-success',
    minicartCounter: '.minicart-wrapper .counter-number',
    cartItemName: '.cart.item .product-item-name',
    cartItem: '.cart.item',
    cartItemQty: '.cart.item input.qty',
    cartItemPrice: '.cart.item .col.price .price',
    cartItemSubtotal: '.cart.item .col.subtotal .price',
    // The totals block, by row class rather than by position: a store with
    // tax or a discount renders extra rows between these three.
    cartSubtotal: '.cart-totals .totals.sub .price',
    cartShipping: '.cart-totals .totals.shipping .price',
    cartGrandTotal: '.cart-totals .grand .price',
    // The discount row has no class of its own on the cart page --
    // Magento_SalesRule's cart/totals/discount.html renders a bare
    // tr.totals -- so it is found by the coupon label only it carries.
    cartDiscount: '.cart-totals tr.totals:has(.discount.coupon) .price',
    // Apply Discount Code. A collapsible that arrives closed, over a form
    // whose button is type="button" and submits through the discountCode
    // widget, so the button only works once that widget has loaded. The
    // toggle is the collapsible's title, which is where mage/collapsible
    // records whether it is open (aria-expanded).
    couponToggle: '#block-discount [data-role="title"]',
    couponInput: '#coupon_code',
    couponApply: '#discount-coupon-form button.action.apply',
    // The checkout sidebar's totals. Here the discount row does have its own
    // class (summary/discount.html), unlike on the cart page.
    summaryDiscount: '.opc-block-summary tr.totals.discount .price',
    summaryShipping: '.opc-block-summary tr.totals.shipping .price',
    summaryGrandTotal: '.opc-block-summary tr.grand.totals .price',
    // The price beside a shipping method on the shipping step.
    shippingMethodRow: '#checkout-shipping-method-load tr.row',
    proceedToCheckout: 'button[data-role="proceed-to-checkout"]',
    checkoutEmail: '#customer-email',
    shippingForm: '#co-shipping-form',
    shippingMethod: 'input[value="flatrate_flatrate"]',
    nextButton: 'button[data-role="opc-continue"]',
    paymentSection: '#checkout-step-payment',
    placeOrder: '#checkout-payment-method-load button.action.checkout.primary',
    successPageTitle: '.page-title',
    successBlock: '.checkout-success',
    // The increment id on the success page, as a link. success.phtml wraps it
    // in a.order-number only when the viewer can open the order, so this
    // matches for a signed-in shopper and not for a guest -- which is why the
    // guest spec matches the digits in the block instead.
    successOrderNumber: '.checkout-success a.order-number',

    // Checkout with an address already on the account. Measured on this store
    // with one saved address: the address is preselected in
    // .shipping-address-item.selected-item, and #co-shipping-form is still in
    // the DOM but hidden -- it is the New Address popup's form. So a spec
    // asserts that form is not *visible*; neither its absence nor its
    // presence says anything.
    checkoutSelectedAddress: '.shipping-address-item.selected-item',
    // The Ship To / shipping-method recap the payment step renders, in that
    // order: two blocks with the same class.
    checkoutShipTo: '.opc-block-shipping-information .shipping-information-content',

    // Account registration. Luma's own form, so it belongs in Luma's map:
    // firstname and lastname come from a shared name fieldset template, which
    // is why their ids carry no prefix while the email field's does.
    registerForm: '#form-validate',
    registerFirstName: '#firstname',
    registerLastName: '#lastname',
    registerEmail: '#email_address',
    registerPassword: '#password',
    registerPasswordConfirm: '#password-confirmation',
    registerSubmit: '#form-validate button[type="submit"]',

    // The address book's own form, which is #form-validate too -- the same id
    // the registration form uses, on a different page. Named separately so a
    // spec reads as what it is doing rather than as which template Magento
    // happened to reuse.
    addressForm: '#form-validate',
    addressSubmit: '#form-validate button[type="submit"]',
    // The Default Billing Address box on the Address Book page. The first
    // address a customer saves becomes the default for both billing and
    // shipping, so this is where a just-saved first address shows up.
    defaultBillingAddress: '.box-address-billing .box-content',
    errorMessage: '.message-error',
    successMessage: '.message-success',

    // Sign-in. Every selector here is scoped to .login-container, and that is
    // not tidiness. Magento renders the authentication popup -- the one
    // checkout opens -- into every page, and it carries a second copy of this
    // form with the SAME ids. Measured on the login page of Mage-OS 4.0.0:
    //
    //   #pass           name=password          hidden   (the popup)
    //   #password       name=login[password]   visible  (the form)
    //   #customer-email name=username          hidden   (the popup)
    //   #email          name=login[username]   visible  (the form)
    //   #send2          .action-login.secondary hidden  (the popup)
    //   #send2          .login.primary         visible  (the form)
    //
    // So an unscoped #send2 or #pass resolves to a hidden element and the
    // spec times out waiting for it to become clickable -- which reads as a
    // broken page rather than as a selector that matched the wrong copy.
    // .login-container holds only the real form.
    loginContainer: '.login-container',
    loginEmail: '.login-container input[name="login[username]"]',
    loginPassword: '.login-container input[name="login[password]"]',
    loginSubmit: '.login-container button#send2',

    // The account dashboard's Contact Information box. Server rendered,
    // unlike the header greeting, which arrives with private content and is
    // therefore a worse thing to assert on.
    accountInformation: '.box-information .box-content',
    // Luma renders the sign-out link four times -- header panel, account
    // menu, and the two copies the authentication popup brings -- and hides
    // every one of them until the header's customer-welcome switch is
    // clicked.
    customerWelcomeToggle: '.panel.header .customer-welcome button.action.switch',
    signOut: 'a[href*="customer/account/logout"]',

    // My Orders, and the order page it links to. The grid and the order's own
    // items table are both #my-orders-table -- sales_order_history.phtml and
    // order_items.phtml give them the same id -- so the grid is addressed
    // through its cells and the order through .table-order-items.
    orderHistoryRow: '#my-orders-table tbody tr',
    orderHistoryId: 'td.col.id',
    orderHistoryStatus: 'td.col.status',
    orderHistoryView: 'a.action.view',
    orderStatus: '.order-status',
    orderItems: '.table-order-items',
    // td, not th: the items table repeats every column label in its header.
    orderItemSku: '.table-order-items td.col.sku',
    orderItemName: '.table-order-items .product-item-name',
    // The chosen options a line carries, rendered under its name. Their
    // presence is what says the sku below belongs to a variant.
    orderItemOptions: '.table-order-items .item-options',
};

/**
 * Magento appends catalog/seo/product_url_suffix to a product's url key. The
 * default is .html and this gate never changes it, so a spec that navigates
 * straight to a product it just created can build the path itself instead of
 * hunting for a link to it.
 */
export const productUrlSuffix = process.env.MAGENTO_PRODUCT_URL_SUFFIX ?? '.html';

/** The storefront path for a product url key, e.g. storefrontUrl('a-product'). */
export function productUrl(urlKey: string): string {
    return `/${urlKey}${productUrlSuffix}`;
}

export const categoryUrlSuffix = process.env.MAGENTO_CATEGORY_URL_SUFFIX ?? '.html';

/**
 * Separate from productUrl because Magento configures the two suffixes
 * separately -- catalog/seo/category_url_suffix and product_url_suffix -- and
 * a store that changed one and not the other is a perfectly ordinary store.
 */
export function categoryUrl(urlKey: string): string {
    return `/${urlKey}${categoryUrlSuffix}`;
}
