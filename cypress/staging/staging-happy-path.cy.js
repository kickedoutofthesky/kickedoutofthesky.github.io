/* global cy, Cypress */
/**
 * Integration Tests - Live staging API (no mocks)
 *
 * Calls https://api-staging.kickedoutofthesky.com for real. Lives outside
 * cypress/e2e so the default suite never hits the live API.
 *
 * Run: npm run dev:staging, then npm run test:e2e:staging
 *
 * The checkout test builds a multi-product cart, checks every line (incl. its image) on the Stripe page,
 * and completes a real Stripe test-mode payment (card 4242) on staging.
 *
 * Prices aren't hard-coded because Printful rates change; the UI is checked
 * against whatever the API returns.
 */

const STAGING_API = "https://api-staging.kickedoutofthesky.com";

// Unisex Tee w/ Color Block Graphic - Black / XS
const TEE = { productKey: "product_425342399", color: "Black", size: "XS", variantId: 5284973953 };

const CATALOG = require("../../store/data/merch.config.json").products;

// Stripe's line name comes from the catalog's display_name, not the Printful title
const stripeLineName = ({ productKey, color, size }) => {
  const id = productKey.replace("product_", "");
  const product = Object.entries(CATALOG).find(([key, p]) => p.product_key === productKey || key === id)[1];
  const isSticker = product.garment === "Sticker";
  const displayName = isSticker ? size.replace(/(\d+)x(\d+)/, "$1″×$2″") : `${color} / ${size}`;
  return `${product.display_name} - ${displayName}`;
};

// Set CYPRESS_STAGING_TEST_EMAIL to your own address to receive the real confirmation email from the 4242 payment
const CUSTOMER_EMAIL = Cypress.env("STAGING_TEST_EMAIL") || "staging-test@example.com";

const formatCents = cents => `$${(cents / 100).toFixed(2)}`;

const visitCartWith = quantity => {
  // ?api=staging forces the staging API regardless of which port serves the frontend
  cy.visit("/store/cart.html?api=staging", {
    onBeforeLoad(win) {
      win.localStorage.setItem(
        "kots_cart",
        JSON.stringify([{ productKey: TEE.productKey, color: TEE.color, size: TEE.size, quantity }])
      );
      win.localStorage.removeItem("kots_ship_country");
      // No region in the locale, so the dropdown starts open with nothing preselected
      Object.defineProperty(win.navigator, "language", { value: "en", configurable: true });
    },
  });
  cy.window().its("__API_URL__").should("eq", STAGING_API);
};

const estimateShipping = (country, quantity) => {
  visitCartWith(quantity);
  cy.openShippingCountry();
  cy.get("#shipping-country").select(country);
  return cy.wait("@shipping", { timeout: 30000 });
};

describe("Integration Tests - Live staging API (no mocks)", () => {
  beforeEach(() => {
    // Registered after the global mocks in cypress/support/e2e.js, so these take
    // precedence and let the requests through to the real API
    cy.intercept("POST", "**/api/calculate-shipping", req => req.continue()).as("shipping");
    // With chromeWebSecurity off (needed for Stripe), Chrome omits the Origin header that real browsers
    // send; the backend builds Stripe's return URLs from it, so add it back
    cy.intercept("POST", "**/api/create-checkout-session", req => {
      req.headers.origin = new URL(Cypress.config("baseUrl")).origin;
      req.continue();
    }).as("checkout");
  });

  describe("POST /api/calculate-shipping", () => {
    it("sends the cart items and shows the cheapest option returned", () => {
      estimateShipping("US", 2).then(({ request, response }) => {
        expect(request.body).to.deep.equal({
          country: "US",
          items: [{ variant_id: TEE.variantId, quantity: 2 }],
        });
        expect(response.statusCode).to.eq(200);

        const amount = response.body.shipping_options[0].shipping_rate_data.fixed_amount.amount;
        expect(amount).to.be.a("number").and.be.greaterThan(0);
        cy.get("#shipping-estimate").should("contain", formatCents(amount));
      });
    });

    it("prices the whole cart, not a single item", () => {
      estimateShipping("PT", 1).then(({ response: single }) => {
        const singleAmount = single.body.shipping_options[0].shipping_rate_data.fixed_amount.amount;

        estimateShipping("PT", 5).then(({ response: multiple }) => {
          const multipleAmount = multiple.body.shipping_options[0].shipping_rate_data.fixed_amount.amount;
          expect(multipleAmount).to.be.greaterThan(singleAmount);
          cy.get("#shipping-estimate").should("contain", formatCents(multipleAmount));
        });
      });
    });

    it("never offers a blocked country, and the API still rejects one sent directly", () => {
      visitCartWith(1);
      cy.get("#shipping-country option").should("have.length.greaterThan", 100);
      ["BY", "CU", "IR", "KP", "RU", "SY", "VE"].forEach(code => {
        cy.get(`#shipping-country option[value='${code}']`).should("not.exist");
      });
      cy.get("#shipping-country option[value='UA']").should("exist");

      cy.request({
        method: "POST",
        url: `${STAGING_API}/api/calculate-shipping`,
        body: { country: "RU", items: [{ variant_id: TEE.variantId, quantity: 1 }] },
        failOnStatusCode: false,
      })
        .its("status")
        .should("eq", 400);

      cy.openShippingCountry();
      cy.get("#shipping-country").select("US");
      cy.wait("@shipping", { timeout: 30000 }).its("response.statusCode").should("eq", 200);
      cy.get("#shipping-estimate")
        .invoke("text")
        .should("match", /^\$\d+\.\d{2}/);
      cy.get("#terms-checkbox").check({ force: true });
      cy.get("#checkout-btn").should("not.be.disabled");
    });
  });

  describe("Checkout with Stripe test card", () => {
    // Two products, one of them in two sizes, with quantities above 1
    const ORDER = [
      {
        productKey: "product_425342399",
        color: "Black",
        size: "XS",
        quantity: 2,
        variantId: 5284973953,
        unitCents: 3000,
        image: "Unisex Tee w Color Block Graphic - Front - Black.jpg",
      },
      {
        productKey: "product_425342399",
        color: "Black",
        size: "L",
        quantity: 1,
        variantId: 5284973956,
        unitCents: 3000,
        image: "Unisex Tee w Color Block Graphic - Front - Black.jpg",
      },
      {
        productKey: "product_421115395",
        color: "Satin",
        size: "3x3",
        quantity: 3,
        variantId: 5209549630,
        unitCents: 550,
        image: "Die-cut Sticker w Text - Front - Satin.jpg",
      },
    ];
    const LINES = ORDER.map(line => ({
      ...line,
      name: stripeLineName(line),
      total: formatCents(line.unitCents * line.quantity),
    }));
    const TOTAL_QUANTITY = ORDER.reduce((sum, line) => sum + line.quantity, 0);
    const SUBTOTAL = formatCents(ORDER.reduce((sum, line) => sum + line.unitCents * line.quantity, 0));

    // Builds the cart, goes to Stripe and checks the order summary there. With pay=true it also pays with 4242
    // and checks the order page.
    const checkout = pay => {
      // Desktop width so Stripe shows the order summary expanded
      cy.viewport(1280, 900);

      cy.intercept("GET", "**/api/order-details*", req => req.continue()).as("orderDetails");

      // Build the cart through the product pages
      cy.visit("/store/cart.html?api=staging", {
        onBeforeLoad(win) {
          win.localStorage.setItem("kots_cart", "[]");
          win.localStorage.removeItem("kots_ship_country");
        },
      });
      ORDER.forEach(({ productKey, color, size, quantity }) => {
        cy.visit(`/store/product.html?key=${productKey}`);
        cy.get("[data-testid='product-title']").should("be.visible");
        cy.chooseVariant({ color, size, quantity });
        cy.get("#add-to-cart-btn").click();
        cy.location("pathname").should("eq", "/store/cart.html");
      });

      cy.window().its("__API_URL__").should("eq", STAGING_API);
      cy.get("[data-testid='cart-item']").should("have.length", ORDER.length);
      cy.get("[data-testid='cart-count']").should("have.text", String(TOTAL_QUANTITY));
      cy.get("[data-testid='cart-subtotal']").should("have.text", SUBTOTAL);
      LINES.forEach(({ quantity, image }, i) => {
        cy.get("[data-testid='cart-item']")
          .eq(i)
          .find("[data-testid='quantity-input']")
          .should("have.value", String(quantity));
        cy.get("[data-testid='cart-item']").eq(i).find("img").shouldShowImage(image);
      });

      const expectedItems = ORDER.map(({ variantId, quantity }) => ({ variantId: String(variantId), quantity }));

      // The cheapest option is what the cart shows and what Stripe should preselect and charge
      let estimate;
      cy.openShippingCountry();
      cy.get("#shipping-country").select("US");
      cy.wait("@shipping", { timeout: 30000 }).then(({ request, response }) => {
        expect(request.body.items).to.deep.equal(
          ORDER.map(({ variantId, quantity }) => ({ variant_id: variantId, quantity }))
        );
        expect(response.statusCode).to.eq(200);
        const rate = response.body.shipping_options[0].shipping_rate_data;
        estimate = { name: rate.display_name, amount: formatCents(rate.fixed_amount.amount) };
        cy.get("#shipping-estimate").should("contain", estimate.amount);
      });

      cy.get("#terms-checkbox").check({ force: true });
      cy.get("#checkout-btn").click();

      cy.wait("@checkout", { timeout: 30000 }).then(({ request, response }) => {
        const { tracking, ...body } = request.body;
        expect(body).to.deep.equal({ items: expectedItems, country: "US", termsAccepted: true });
        expect(tracking).to.have.property("event_id");
        expect(response.statusCode).to.eq(200);
        expect(response.body.url).to.match(/^https:\/\/checkout\.stripe\.com\/[a-z]\/pay\/cs_test_/);
      });

      // cy.then so the args are read after the shipping estimate has been captured
      cy.then(() =>
        cy.origin(
          "https://checkout.stripe.com",
          { args: { lines: LINES, shipping: estimate, email: CUSTOMER_EMAIL, pay } },
          ({ lines, shipping, email, pay }) => {
            // Stripe's wallet buttons (Apple/Google Pay) can't mount inside Cypress's frame, and in headless Chrome
            // the paymentRequest/paymentForm elements fail the same way; the card form still works.
            // Any other error still fails the test.
            cy.on("uncaught:exception", err => {
              const message = err.message || "";
              return !(
                message.includes("expressCheckout Element") || message.includes("Element didn't mount normally")
              );
            });
            // Stripe Adaptive Pricing shows the visitor's local currency (EUR, GBP, ...), so on the Stripe page
            // amounts are only checked to be a non-zero money value; USD amounts are asserted on our own cart and
            // order pages, where the currency is fixed.
            const expectMoney = $el => {
              const text = $el.text().trim();
              expect(text, "amount").to.match(/^[$€£]\s?\d/);
              expect(parseFloat(text.replace(/[^\d.]/g, "")), "amount value").to.be.greaterThan(0);
            };
            // Stripe lists one line per cart line, with the cart quantities
            cy.get(".LineItem", { timeout: 30000 }).should("have.length", lines.length);
            // Stripe proxies product images; the original URL is hex-encoded in a path segment after cloudfront.net
            const originalImageUrl = src => {
              const parts = decodeURIComponent(src).split("/");
              const hex = parts[parts.findIndex(part => part.endsWith("cloudfront.net")) + 2] || "";
              return decodeURI((hex.match(/../g) || []).map(h => String.fromCharCode(parseInt(h, 16))).join(""));
            };
            lines.forEach(({ name, quantity, image }, i) => {
              cy.get(".LineItem")
                .eq(i)
                .within(() => {
                  cy.get("[data-testid='line-item-product-name']").should("contain", name);
                  cy.get("[data-testid='line-item-quantity']").should("have.text", `Qty ${quantity}`);
                  cy.get("[data-testid='line-item-total-amount']").should(expectMoney);
                  cy.get("[data-testid='line-item-image'] img")
                    .scrollIntoView()
                    .should($img => {
                      const img = $img[0];
                      expect(originalImageUrl(img.currentSrc || img.src), "image sent to Stripe").to.eq(
                        `https://www.kickedoutofthesky.com/store/assets/images/${image}`
                      );
                      expect(img.complete, "image finished loading").to.eq(true);
                      expect(img.naturalWidth, "image width").to.be.greaterThan(0);
                    });
                });
            });
            cy.get("[data-testid='order-details-footer-subtotal-amount']").should(expectMoney);

            if (!pay) return;

            cy.get("#email", { timeout: 30000 }).type(email);

            cy.get("body").then($body => {
              const manualEntry = $body.find("button:contains('Enter address manually')");
              if (manualEntry.length) cy.wrap(manualEntry).click();
            });
            cy.get("#shippingName").type("Staging Test");
            cy.get("#shippingAddressLine1").type("123 Main St");
            cy.get("#shippingLocality").type("Dallas");
            cy.get("#shippingPostalCode").type("75201");
            cy.get("#shippingAdministrativeArea").select("TX");

            // Stripe offers the same rates; the cart's estimate is preselected and charged
            cy.get(".ShippingSelector--selectedOption", { timeout: 30000 })
              .should("contain", shipping.name)
              .find("[class*=Amount], [class*=amount]")
              .should("exist");
            cy.get(".OrderDetailsFooter-subtotalItems").should("contain", "Shipping");

            cy.get("#cardNumber").type("4242424242424242");
            cy.get("#cardExpiry").type("1234");
            cy.get("#cardCvc").type("123");

            // Don't save the test details with Stripe Link
            cy.get("body").then($body => {
              if ($body.find("#enableStripePass").length) {
                cy.get("#enableStripePass").uncheck({ force: true });
                cy.get("#enableStripePass").should("not.be.checked");
              }
            });

            cy.get("[data-testid=hosted-payment-submit-button]").click();
          }
        )
      );

      if (!pay) return;

      // Stripe returns to the frontend that started the checkout (success_url built from the request Origin)
      cy.location("origin", { timeout: 60000 }).should("eq", new URL(Cypress.config("baseUrl")).origin);
      cy.location("pathname").should("eq", "/store/success.html");
      cy.location("search").should("match", /session_id=cs_test_/);

      cy.wait("@orderDetails", { timeout: 30000 }).its("response.statusCode").should("eq", 200);
      cy.contains("h1", "Order Successful");
      cy.get("#order-items > div").should("have.length", LINES.length);
      LINES.forEach(({ name, quantity, image }, i) => {
        cy.get("#order-items > div").eq(i).should("contain", name.split(" - ")[0]).and("contain", `Qty: ${quantity}`);
        cy.get("#order-items > div").eq(i).find("img").shouldShowImage(image);
      });
      cy.get("#summary-subtotal").should("have.text", SUBTOTAL);
      cy.then(() => cy.get("#summary-shipping").should("have.text", estimate.amount));
      cy.get("#customer-email").should("have.text", CUSTOMER_EMAIL);
      cy.get("#shipping-address").should("contain", "123 Main St").and("contain", "Dallas");
      cy.get("#summary-total")
        .invoke("text")
        .should("match", /^\$\d+\.\d{2}$/);
      cy.window().its("localStorage").invoke("getItem", "kots_cart").should("eq", "[]");
    };

    it("checks out a multi-product cart and shows every line on Stripe", () => {
      checkout(false);
    });

    // Stripe's hosted payment form can't be automated reliably, so paying is opt-in:
    // CYPRESS_STAGING_PAY=1 [CYPRESS_STAGING_TEST_EMAIL=you@example.com] npm run test:e2e:staging
    const payIt = Cypress.env("STAGING_PAY") ? it : it.skip;
    payIt("pays with 4242 and shows the order", () => {
      checkout(true);
    });
  });
});
