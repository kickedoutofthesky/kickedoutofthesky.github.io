/* eslint-disable no-undef */

// Checkout from the cart page: POST /api/create-checkout-session, redirect to the
// returned Stripe URL, and the error/double-submit handling around it.

const TEE = { productKey: "product_421296994", color: "Black", size: "M" }; // variant 5634425976
const STICKER = { productKey: "product_421115395", color: "Satin", size: "3x3" }; // variant 5209549630
const TEE_IMAGE = "Unisex Tee w Text - Front - Black.jpg";
const STICKER_IMAGE = "Die-cut Sticker w Text - Front - Satin.jpg";

// Same-origin stand-in for the Stripe Checkout URL so the redirect can be observed
const STRIPE_URL = "/store/success.html?session_id=cs_test_checkout";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const ORDER_DETAILS = {
  customer: { name: "Jane Fan", email: "jane@example.com" },
  shippingAddress: { line1: "1 Main St", city: "Austin", state: "TX", postal_code: "78701", country: "US" },
  lineItems: [{ name: "Unisex Tee w/ Text - Black / M", quantity: 1, unitPrice: 2500, amount: 2500 }],
  orderSummary: { subtotal: 2500, shipping: 999, tax: 0, total: 3499 },
  currency: "USD",
};

function readyCartForCheckout(cart, country = "US") {
  cy.visitWith("/store/cart.html", { cart });
  cy.get("[data-testid='cart-item']").should("have.length", cart.length);
  cy.selectShippingCountry(country);
  cy.acceptTerms();
  cy.get("#checkout-btn").should("not.be.disabled");
}

describe("Checkout", () => {
  it("completes the purchase flow from the store to the Stripe redirect", () => {
    cy.intercept("POST", "**/api/create-checkout-session", { statusCode: 200, body: { url: STRIPE_URL } }).as(
      "createSession"
    );
    cy.intercept("GET", "**/api/order-details?session_id=cs_test_checkout", {
      statusCode: 200,
      body: ORDER_DETAILS,
    }).as("orderDetails");

    cy.visitWith("/store/");
    cy.get(`a[href='product.html?key=${TEE.productKey}']`).click();
    cy.get("[data-testid='product-title']").should("have.text", "Text Tee");
    cy.chooseVariant({ color: TEE.color, size: TEE.size });
    cy.get("#add-to-cart-btn").click();

    cy.location("pathname").should("eq", "/store/cart.html");
    cy.get("[data-testid='cart-count']").should("have.text", "1");
    cy.get("[data-testid='cart-item']").should("have.length", 1);

    cy.selectShippingCountry("US");
    cy.acceptTerms();
    cy.get("#checkout-btn").click();

    cy.wait("@createSession")
      .its("request.body")
      .should(body => {
        const { tracking, ...rest } = body;
        expect(rest).to.deep.equal({
          items: [{ variantId: "5634425976", quantity: 1 }],
          country: "US",
          termsAccepted: true,
        });
        // Consent was not given, so only the event id and consent:false are sent
        expect(tracking).to.deep.equal({ event_id: tracking.event_id, consent: false });
        expect(tracking.event_id).to.match(UUID);
      });

    cy.location("pathname").should("eq", "/store/success.html");
    cy.wait("@orderDetails");
    cy.contains("Order Successful");
    cy.window().its("localStorage").invoke("getItem", "kots_cart").should("eq", "[]");
  });

  it("labels the snapback's Black/ Silver colour as Black / Silver in the picker and cart", () => {
    cy.visitWith("/store/product.html?key=product_424963286");
    cy.get("[data-testid='product-title']").should("have.text", "Star Logo Snapback");
    cy.get("[data-testid='color-select'] option[value='Black/ Silver']").should("have.text", "Black / Silver");
    cy.get("[data-testid='color-select'] option[value='Black']").should("have.text", "Black");
    cy.chooseVariant({ color: "Black/ Silver", size: "One Size" });
    cy.get("#add-to-cart-btn").click();
    cy.location("pathname").should("eq", "/store/cart.html");
    cy.get("[data-testid='cart-item']").should("contain", "Color: Black / Silver");
  });

  it("shows the trucker cap colour as Black / White and still adds and checks out its variant", () => {
    cy.intercept("POST", "**/api/create-checkout-session", { statusCode: 200, body: { url: STRIPE_URL } }).as(
      "createSession"
    );
    cy.intercept("GET", "**/api/order-details?session_id=cs_test_checkout", {
      statusCode: 200,
      body: ORDER_DETAILS,
    });

    cy.visitWith("/store/product.html?key=product_421115397");
    cy.get("[data-testid='product-title']").should("have.text", "Star Logo Trucker Cap");
    // Customers see the colour_names label; the value stays the colour key carts and images use
    cy.get("[data-testid='color-select'] option").should("have.length", 1).first().should("have.text", "Black / White");
    cy.get("[data-testid='color-select']").should("have.value", "Black & White");
    cy.chooseVariant({ size: "One Size" });
    cy.get("#add-to-cart-btn").click();

    cy.location("pathname").should("eq", "/store/cart.html");
    cy.window()
      .its("localStorage")
      .invoke("getItem", "kots_cart")
      .then(raw => expect(JSON.parse(raw)[0]).to.include({ productKey: "product_421115397", color: "Black & White" }));
    cy.get("[data-testid='cart-item']").should("contain", "Color: Black / White").and("not.contain", "Black & White");
    cy.get("[data-testid='cart-item'] img").should("have.attr", "alt", "Star Logo Trucker Cap");

    cy.selectShippingCountry("US");
    cy.acceptTerms();
    cy.get("#checkout-btn").click();
    cy.wait("@createSession")
      .its("request.body.items")
      .should("deep.equal", [{ variantId: "5209549634", quantity: 1 }]);
    cy.location("pathname").should("eq", "/store/success.html");
  });

  it("builds a multi-product cart in the store and sends every line, with quantities, to checkout", () => {
    const MULTI_ORDER_DETAILS = {
      ...ORDER_DETAILS,
      lineItems: [
        { name: "Unisex Tee w/ Text - Black / M", quantity: 3, unitPrice: 2500, amount: 7500 },
        { name: "Unisex Tee w/ Text - Black / L", quantity: 1, unitPrice: 2500, amount: 2500 },
        { name: "Die-cut Sticker w/ Text - 3″×3″", quantity: 3, unitPrice: 550, amount: 1650 },
      ],
      orderSummary: { subtotal: 11650, shipping: 999, tax: 0, total: 12649 },
    };
    cy.intercept("POST", "**/api/create-checkout-session", { statusCode: 200, body: { url: STRIPE_URL } }).as(
      "createSession"
    );
    cy.intercept("GET", "**/api/order-details?session_id=cs_test_checkout", {
      statusCode: 200,
      body: MULTI_ORDER_DETAILS,
    }).as("orderDetails");

    // Same tee and size added twice (should merge), the tee in a second size, and a second product
    [
      { ...TEE, quantity: 2 },
      { ...TEE, size: "L", quantity: 1 },
      { ...STICKER, quantity: 3 },
      { ...TEE, quantity: 1 },
    ].forEach(({ productKey, color, size, quantity }, i) => {
      if (i === 0) {
        cy.visitWith(`/store/product.html?key=${productKey}`, { cart: [] });
      } else {
        cy.visit(`/store/product.html?key=${productKey}`);
      }
      cy.get("[data-testid='product-title']").should("be.visible");
      cy.chooseVariant({ color, size, quantity });
      cy.get("#add-to-cart-btn").click();
      cy.location("pathname").should("eq", "/store/cart.html");
    });

    cy.get("[data-testid='cart-item']").should("have.length", 3);
    cy.get("[data-testid='cart-count']").should("have.text", "7");
    [
      { name: "Text Tee", detail: "Size: M", quantity: "3", image: TEE_IMAGE },
      { name: "Text Tee", detail: "Size: L", quantity: "1", image: TEE_IMAGE },
      { name: "Text Sticker", detail: "Size: 3x3", quantity: "3", image: STICKER_IMAGE },
    ].forEach(({ name, detail, quantity, image }, i) => {
      cy.get("[data-testid='cart-item']")
        .eq(i)
        .within(() => {
          cy.get("[data-testid='item-name']").should("have.text", name);
          cy.contains("p", detail);
          cy.get("[data-testid='quantity-input']").should("have.value", quantity);
          cy.get("img").shouldShowImage(image);
        });
    });
    cy.get("[data-testid='cart-subtotal']").should("have.text", "$136.50");

    cy.selectShippingCountry("CA");
    cy.get("@calculateShipping")
      .its("request.body.items")
      .should("deep.equal", [
        { variant_id: 5634425976, quantity: 3 },
        { variant_id: 5634425977, quantity: 1 },
        { variant_id: 5209549630, quantity: 3 },
      ]);
    cy.acceptTerms();
    cy.get("#checkout-btn").click();

    cy.wait("@createSession")
      .its("request.body")
      .should(body => {
        const { tracking, ...rest } = body;
        expect(rest).to.deep.equal({
          items: [
            { variantId: "5634425976", quantity: 3 },
            { variantId: "5634425977", quantity: 1 },
            { variantId: "5209549630", quantity: 3 },
          ],
          country: "CA",
          termsAccepted: true,
        });
        expect(tracking.consent).to.eq(false);
      });

    cy.location("pathname").should("eq", "/store/success.html");
    cy.wait("@orderDetails");
    cy.get("#order-items > div").should("have.length", 3);
    [TEE_IMAGE, TEE_IMAGE, STICKER_IMAGE].forEach((image, i) => {
      const { quantity } = MULTI_ORDER_DETAILS.lineItems[i];
      const title = ["Text Tee", "Text Tee", "Text Sticker"][i];
      cy.get("#order-items > div").eq(i).should("contain", title).and("contain", `Qty: ${quantity}`);
      cy.get("#order-items > div").eq(i).find("img").shouldShowImage(image);
    });
    cy.get("#summary-subtotal").should("have.text", "$116.50");
    cy.window().its("localStorage").invoke("getItem", "kots_cart").should("eq", "[]");
  });

  it("shows a processing state, locks the form and ignores repeat clicks while the session is created", () => {
    cy.intercept("POST", "**/api/create-checkout-session", {
      statusCode: 200,
      body: { url: STRIPE_URL },
      delay: 1500,
    }).as("createSession");
    cy.intercept("GET", "**/api/order-details*", { statusCode: 200, body: ORDER_DETAILS });

    readyCartForCheckout([{ ...TEE, quantity: 1 }]);
    cy.get("#checkout-btn").click();

    cy.get("#checkout-btn").should("be.disabled").and("have.text", "Processing...");
    cy.get("#shipping-country").should("be.disabled");
    cy.get("#checkout-btn").click({ force: true });

    cy.wait("@createSession");
    cy.location("pathname").should("eq", "/store/success.html");
    cy.get("@createSession.all").should("have.length", 1);
  });

  it("shows the API error, restores the form, and allows a retry", () => {
    let attempts = 0;
    cy.intercept("POST", "**/api/create-checkout-session", req => {
      attempts += 1;
      if (attempts === 1) {
        req.reply({ statusCode: 500, body: { error: "Payment provider unavailable" } });
      } else {
        req.reply({ statusCode: 200, body: { url: STRIPE_URL } });
      }
    }).as("createSession");
    cy.intercept("GET", "**/api/order-details*", { statusCode: 200, body: ORDER_DETAILS });

    readyCartForCheckout([{ ...TEE, quantity: 1 }]);
    cy.get("#checkout-btn").click();
    cy.wait("@createSession");

    cy.get("#checkout-error").should("be.visible");
    cy.get("#checkout-error-text").should("have.text", "Payment provider unavailable");
    cy.location("pathname").should("eq", "/store/cart.html");
    cy.get("#checkout-btn").should("not.be.disabled").and("contain", "Proceed to Checkout");
    cy.get("#shipping-country").should("not.be.disabled");

    cy.get("#checkout-btn").click();
    cy.wait("@createSession");
    cy.location("pathname").should("eq", "/store/success.html");
  });

  it("explains when the destination is not supported (422 unsupported_destination)", () => {
    cy.intercept("POST", "**/api/create-checkout-session", {
      statusCode: 422,
      body: { code: "unsupported_destination", error: "Unsupported destination" },
    }).as("createSession");

    readyCartForCheckout([{ ...TEE, quantity: 1 }], "CA");
    cy.get("#checkout-btn").click();
    cy.wait("@createSession");

    cy.get("#checkout-error-text").should(
      "have.text",
      "We're not able to ship to Canada right now. Try another destination, or email us and we'll see what we can do."
    );
    cy.get("#checkout-btn").should("be.disabled");
  });

  it("explains and blocks checkout when the destination can't be shipped to (400 SHIPPING_UNAVAILABLE)", () => {
    const printfulText =
      "Shipping to this destination is not possible due to carrier restrictions. Supported countries: " +
      "Albania, Andorra, Argentina, Australia, Austria, Belgium, Brazil, Bulgaria, Canada, Chile, …";
    cy.intercept("POST", "**/api/create-checkout-session", {
      statusCode: 400,
      body: { code: "SHIPPING_UNAVAILABLE", error: printfulText },
    }).as("createSession");

    readyCartForCheckout([{ ...TEE, quantity: 1 }], "CA");
    cy.get("#checkout-btn").click();
    cy.wait("@createSession");

    // Our own short message, never the API's text
    cy.get("#checkout-error-text").should(
      "have.text",
      "We're not able to ship to Canada right now. Try another destination, or email us and we'll see what we can do."
    );
    cy.get("#checkout-error").should("not.contain", "Supported countries").and("not.contain", "carrier restrictions");
    cy.get("#checkout-btn").should("be.disabled").and("contain", "Proceed to Checkout");
    cy.get("@createSession.all").should("have.length", 1);

    // Choosing another country unblocks it
    cy.openShippingCountry();
    cy.get("#shipping-country").select("US");
    cy.get("#checkout-error").should("not.be.visible");
    cy.get("#checkout-btn").should("not.be.disabled");
  });

  it("falls back to a generic message when the error response has no message", () => {
    cy.intercept("POST", "**/api/create-checkout-session", { statusCode: 400, body: {} }).as("createSession");

    readyCartForCheckout([{ ...TEE, quantity: 1 }]);
    cy.get("#checkout-btn").click();
    cy.wait("@createSession");

    cy.get("#checkout-error-text").should("have.text", "Checkout failed. Please try again.");
  });

  it("shows an error and stays on the cart when the request fails or returns no URL", () => {
    cy.intercept("POST", "**/api/create-checkout-session", { forceNetworkError: true }).as("networkError");

    readyCartForCheckout([{ ...TEE, quantity: 1 }]);
    cy.get("#checkout-btn").click();
    cy.wait("@networkError");
    cy.get("#checkout-error").should("be.visible");
    cy.get("#checkout-error-text").should("not.be.empty");
    cy.get("#checkout-btn").should("not.be.disabled").and("have.text", "Proceed to Checkout");

    cy.intercept("POST", "**/api/create-checkout-session", { statusCode: 200, body: {} }).as("noUrl");
    cy.get("#checkout-btn").click();
    cy.wait("@noUrl");
    cy.get("#checkout-error-text").should("have.text", "No redirect_url provided by server");
    cy.location("pathname").should("eq", "/store/cart.html");
  });

  it("blocks checkout without calling the API when a cart item no longer exists", () => {
    cy.intercept("POST", "**/api/create-checkout-session", { statusCode: 200, body: { url: STRIPE_URL } }).as(
      "createSession"
    );

    // The Black hoodie is not offered in XS
    readyCartForCheckout([
      { ...TEE, quantity: 1 },
      { productKey: "product_425256483", color: "Black", size: "XS", quantity: 1 },
    ]);
    cy.get("#checkout-btn").click();

    cy.get("#checkout-error-text")
      .should("contain", "Cannot proceed to checkout")
      .and("contain", 'Size "XS" not available');
    cy.wait(300);
    cy.get("@createSession.all").should("have.length", 0);
  });
});
