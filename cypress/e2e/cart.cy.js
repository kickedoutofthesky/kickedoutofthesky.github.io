/* eslint-disable no-undef */

// Cart page (store/cart.html + cart-display.js): items, quantities, subtotal,
// country dropdown, shipping estimate and checkout button state.

const TEE = { productKey: "product_421296994", color: "Black", size: "M" }; // Unisex Tee w/ Text, $30.00, variant 5634425976
const STICKER = { productKey: "product_421115395", color: "Satin", size: "3x3" }; // Die-cut Sticker w/ Text, $5.50, variant 5209549630

const shippingReply = amount => ({
  statusCode: 200,
  body: { shipping_options: [{ shipping_rate_data: { fixed_amount: { amount, currency: "usd" } } }] },
});

describe("Cart page", () => {
  describe("Empty cart", () => {
    it("shows the empty state with a link back to the store and hides the order summary", () => {
      cy.visitWith("/store/cart.html");

      cy.get("[data-testid='empty-cart-message']").should("be.visible").and("contain", "Your cart is empty");
      cy.get("#empty-cart a").should("have.attr", "href", "index.html");
      cy.get("#cart-summary").should("not.be.visible");
      cy.get("[data-testid='cart-item']").should("not.exist");
    });

    it("drops malformed items stored in localStorage", () => {
      cy.visitWith("/store/cart.html", {
        cart: [{ ...TEE, quantity: 0 }, { productKey: TEE.productKey, color: "Black", quantity: 1 }, null],
      });

      cy.get("[data-testid='empty-cart-message']").should("be.visible");
      cy.window().its("localStorage").invoke("getItem", "kots_cart").should("eq", "[]");
    });
  });

  describe("Cart contents", () => {
    beforeEach(() => {
      cy.visitWith("/store/cart.html", {
        cart: [
          { ...TEE, quantity: 2 },
          { ...STICKER, quantity: 1 },
        ],
      });
      cy.get("[data-testid='cart-item']").should("have.length", 2);
    });

    it("renders each item with its variant, unit price and line total, plus the subtotal", () => {
      cy.get("[data-testid='cart-item']")
        .eq(0)
        .within(() => {
          cy.get("[data-testid='item-name']").should("have.text", "Text Tee");
          cy.contains("Color: Black");
          cy.contains("Size: M");
          cy.get("[data-testid='item-price']").should("have.text", "$30.00");
          cy.get("[data-testid='quantity-input']").should("have.value", "2");
          cy.contains("$60.00");
          cy.get("img").should("have.attr", "alt", "Text Tee").shouldShowImage("Unisex Tee w Text - Front - Black.jpg");
        });

      cy.get("[data-testid='cart-item']")
        .eq(1)
        .within(() => {
          cy.get("[data-testid='item-name']").should("have.text", "Text Sticker");
          cy.get("[data-testid='item-price']").should("have.text", "$5.50");
          cy.get("img")
            .should("have.attr", "alt", "Text Sticker")
            .shouldShowImage("Die-cut Sticker w Text - Front - Satin.jpg");
        });

      cy.get("[data-testid='cart-subtotal']").should("have.text", "$65.50");
      cy.get("[data-testid='cart-count']").should("have.text", "3");
    });

    it("increases and decreases quantity with the +/- buttons", () => {
      cy.get("[data-testid='cart-item']").eq(0).find(".cart-qty-btn").last().click();

      cy.get("[data-testid='quantity-input']").eq(0).should("have.value", "3");
      cy.get("[data-testid='cart-subtotal']").should("have.text", "$95.50");
      cy.get("[data-testid='cart-count']").should("have.text", "4");
      cy.window()
        .its("localStorage")
        .invoke("getItem", "kots_cart")
        .then(raw => expect(JSON.parse(raw)[0].quantity).to.eq(3));

      cy.get("[data-testid='cart-item']").eq(0).find(".cart-qty-btn").first().click();
      cy.get("[data-testid='quantity-input']").eq(0).should("have.value", "2");
      cy.get("[data-testid='cart-subtotal']").should("have.text", "$65.50");
    });

    it("removes an item when its quantity is decreased below 1", () => {
      cy.get("[data-testid='cart-item']").eq(1).find(".cart-qty-btn").first().click();

      cy.get("[data-testid='cart-item']").should("have.length", 1);
      cy.get("[data-testid='item-name']").should("have.text", "Text Tee");
      cy.get("[data-testid='cart-subtotal']").should("have.text", "$60.00");
    });

    it("removes items with the trash button and shows the empty state when none are left", () => {
      cy.get("[data-testid='remove-item']").first().click();
      cy.get("[data-testid='cart-item']").should("have.length", 1);
      cy.get("[data-testid='cart-subtotal']").should("have.text", "$5.50");

      cy.get("[data-testid='remove-item']").click();
      cy.get("[data-testid='empty-cart-message']").should("be.visible");
      cy.get("#cart-summary").should("not.be.visible");
      cy.window().its("localStorage").invoke("getItem", "kots_cart").should("eq", "[]");
    });

    it("opens the product page with the item's variant pre-selected when an item is clicked", () => {
      cy.get("[data-testid='item-name']").first().click();

      cy.location("pathname").should("eq", "/store/product.html");
      cy.location("search").should("include", `key=${TEE.productKey}`);
      cy.get("[data-testid='color-select']").should("have.value", "Black");
      cy.get("[data-testid='size-select']").should("have.value", "M");
      cy.get("#quantity").should("have.value", "2");
    });
  });

  // Picks a country even when the dropdown is collapsed into "Shipping to X · Change"
  const pickCountry = code => {
    cy.openShippingCountry();
    cy.get("#shipping-country").select(code);
  };

  describe("Shipping country and estimate", () => {
    beforeEach(() => {
      // A locale without a region so the dropdown starts open with "Select destination…"
      cy.visitWith("/store/cart.html", { cart: [{ ...TEE, quantity: 2 }], locale: "en" });
      cy.get("[data-testid='cart-item']").should("have.length", 1);
    });

    it("keeps the 'Shipping to' line hidden in the HTML until the script decides to show it", () => {
      cy.request("/store/cart.html")
        .its("body")
        .then(html => {
          const line = new DOMParser().parseFromString(html, "text/html").getElementById("shipping-country-line");
          expect(line.style.display).to.eq("none");
        });
    });

    it("populates the country dropdown locally with priority countries first", () => {
      cy.get("#shipping-country option").should("have.length.greaterThan", 100);
      cy.get("#shipping-country option")
        .then($options => [...$options].slice(0, 7).map(o => o.value))
        .should("deep.equal", ["", "US", "CA", "GB", "AU", "DE", "PT"]);
      cy.get("#shipping-country option[value='US']").should("have.text", "United States");
      cy.get("@calculateShipping.all").should("have.length", 0);
      cy.get("[data-testid='shipping-estimate']").should("have.text", "—");
      cy.get("[data-testid='estimated-total']").should("have.text", "—");
    });

    it("shows an estimated total of subtotal plus shipping", () => {
      cy.get("#shipping-country").select("US");
      cy.wait("@calculateShipping");
      cy.get("[data-testid='shipping-estimate']").should("have.text", "$9.99");
      cy.get("[data-testid='cart-subtotal']")
        .invoke("text")
        .then(text => {
          const total = (parseFloat(text.replace(/[^0-9.]/g, "")) + 9.99).toFixed(2);
          cy.get("[data-testid='estimated-total']").should("have.text", `$${total}`);
        });
    });

    it("requests a shipping estimate with the cart's variant IDs and shows the result", () => {
      cy.get("#shipping-country").select("US");

      cy.wait("@calculateShipping")
        .its("request.body")
        .should("deep.equal", {
          country: "US",
          items: [{ variant_id: 5634425976, quantity: 2 }],
        });
      cy.get("[data-testid='shipping-estimate']").should("have.text", "$9.99");
      cy.get("#shipping-country-text").should("be.visible").and("have.text", "Shipping to United States");
      cy.window().its("localStorage").invoke("getItem", "kots_ship_country").should("eq", "US");

      pickCountry("GB");
      cy.wait("@calculateShipping").its("request.body.country").should("eq", "GB");
      cy.get("[data-testid='shipping-estimate']").should("have.text", "$12.00");
      cy.get("#shipping-country-text").should("have.text", "Shipping to United Kingdom");
    });

    it("restores the saved country and estimates shipping on load", () => {
      cy.visitWith("/store/cart.html", {
        cart: [{ ...TEE, quantity: 1 }],
        locale: "en",
        onBeforeLoad: win => win.localStorage.setItem("kots_ship_country", "CA"),
      });

      cy.get("#shipping-country").should("have.value", "CA");
      cy.get("#shipping-country-text").should("have.text", "Shipping to Canada");
      cy.accentRgb().then(accent => cy.get("#shipping-country-change-btn").should("have.css", "color", accent));
      cy.wait("@calculateShipping").its("request.body.country").should("eq", "CA");
      cy.get("[data-testid='shipping-estimate']").should("have.text", "$15.00");
    });

    it("re-estimates once (debounced) with the new quantity after rapid quantity changes", () => {
      cy.selectShippingCountry("US");

      cy.get(".cart-qty-btn").last().click();
      cy.get(".cart-qty-btn").last().click();
      cy.get(".cart-qty-btn").last().click();
      cy.get("[data-testid='quantity-input']").should("have.value", "5");

      cy.wait("@calculateShipping")
        .its("request.body.items")
        .should("deep.equal", [{ variant_id: 5634425976, quantity: 5 }]);
      cy.wait(500);
      cy.get("@calculateShipping.all").should("have.length", 2);
    });

    it("resets the estimate without calling the API when the last item is removed", () => {
      cy.selectShippingCountry("US");
      cy.get("[data-testid='shipping-estimate']").should("have.text", "$9.99");

      cy.get("[data-testid='remove-item']").click();
      cy.get("[data-testid='empty-cart-message']").should("be.visible");
      cy.get("[data-testid='shipping-estimate']").should("have.text", "—");
      cy.wait(500);
      cy.get("@calculateShipping.all").should("have.length", 1);
    });

    ["Shipping to RU is not supported", "Shipping to this country has been disabled"].forEach(error => {
      it(`blocks checkout for a country we can't ship to ("${error}") and clears it when the country changes`, () => {
        // BR is rejected; other countries fall through to the default shipping mock
        cy.intercept("POST", "**/api/calculate-shipping", req => {
          if (req.body.country === "BR") req.reply({ statusCode: 400, body: { error } });
        }).as("disabledCountry");

        cy.acceptTerms();
        cy.get("#shipping-country").select("BR");
        cy.wait("@disabledCountry");
        cy.get("[data-testid='shipping-estimate']").should("have.text", "We can't ship to this country.");
        cy.get("[data-testid='shipping-unavailable']").should("be.visible").and("contain", "We can't ship to Brazil");
        cy.get("#shipping-country").should("be.visible");
        cy.get("#checkout-btn").should("be.disabled");

        pickCountry("US");
        cy.get("[data-testid='shipping-estimate']").should("not.contain", "can't ship");
        cy.get("[data-testid='shipping-estimate']").should("have.text", "$9.99");
        cy.get("[data-testid='shipping-unavailable']").should("not.exist");
        cy.get("#shipping-country-text").should("have.text", "Shipping to United States");
        cy.get("#checkout-btn").should("not.be.disabled");
      });
    });

    it("clears a checkout error when the shipping country changes", () => {
      cy.intercept("POST", "**/api/create-checkout-session", {
        statusCode: 400,
        body: { error: "Shipping to CA is not supported" },
      }).as("createSession");

      cy.selectShippingCountry("CA");
      cy.acceptTerms();
      cy.get("#checkout-btn").click();
      cy.wait("@createSession");
      cy.get("#checkout-error").should("be.visible").and("contain", "Shipping to CA is not supported");

      pickCountry("US");
      cy.get("#checkout-error").should("not.be.visible");
    });

    it("falls back to 'calculated at checkout' when the estimate cannot be fetched", () => {
      cy.intercept("POST", "**/api/calculate-shipping", {
        statusCode: 500,
        body: { error: "Printful unavailable" },
      }).as("serverError");
      cy.get("#shipping-country").select("US");
      cy.wait("@serverError");
      cy.get("[data-testid='shipping-estimate']").should("have.text", "Shipping will be calculated at checkout.");

      cy.intercept("POST", "**/api/calculate-shipping", { forceNetworkError: true }).as("networkError");
      pickCountry("CA");
      cy.wait("@networkError");
      cy.get("[data-testid='shipping-estimate']").should("have.text", "Shipping will be calculated at checkout.");

      cy.intercept("POST", "**/api/calculate-shipping", { statusCode: 200, body: { shipping_options: [] } }).as(
        "noOptions"
      );
      pickCountry("GB");
      cy.wait("@noOptions");
      cy.get("[data-testid='shipping-estimate']").should("have.text", "Shipping will be calculated at checkout.");
    });

    it("shows a placeholder instead of an error when the API rejects the cart data", () => {
      cy.intercept("POST", "**/api/calculate-shipping", {
        statusCode: 400,
        body: { error: "Invalid quantity for variant 5634425976" },
      }).as("badCartData");

      cy.get("#shipping-country").select("US");
      cy.wait("@badCartData");
      cy.get("[data-testid='shipping-estimate']").should("have.text", "—");
    });

    it("uses the latest response when the country changes before an estimate returns", () => {
      const sent = [];
      cy.intercept("POST", "**/api/calculate-shipping", req => {
        sent.push(req.body.country);
        const slow = req.body.country === "AU";
        req.reply({ ...shippingReply(slow ? 2500 : 1400), delay: slow ? 1500 : 0 });
      }).as("racingEstimates");

      cy.get("#shipping-country").select("AU");
      cy.get("[data-testid='shipping-estimate']").should("have.text", "Calculating...");
      // Switch only once the slow AU request is in flight (after the debounce)
      cy.wrap(sent).should("include", "AU");
      pickCountry("DE");

      cy.wait(["@racingEstimates", "@racingEstimates"]);
      cy.get("[data-testid='shipping-estimate']").should("have.text", "$14.00");
    });
  });

  describe("Country names from /api/shipping-countries", () => {
    const PRIORITY = ["US", "CA", "GB", "AU", "DE", "PT"];

    beforeEach(() => {
      // Real response captured from api-staging: 240 { code, name } entries, ~50 not in js/allowed-countries.js
      cy.intercept("GET", "**/api/shipping-countries", { fixture: "shipping-countries.json" }).as("countries");
      cy.visitWith("/store/cart.html", { cart: [{ ...TEE, quantity: 1 }], locale: "en" });
      cy.wait("@countries");
      cy.get("#shipping-country option").should("have.length.greaterThan", 200);
    });

    it("shows a name for every country, priority countries first, the rest alphabetical by name", () => {
      cy.get("#shipping-country option").then($options => {
        const options = [...$options].slice(1).map(o => ({ value: o.value, text: o.textContent.trim() }));
        options.forEach(o => expect(o.text, `${o.value} label`).not.to.match(/^[A-Z]{2}$/));
        expect(options.slice(0, PRIORITY.length).map(o => o.value)).to.deep.equal(PRIORITY);
        const rest = options.slice(PRIORITY.length).map(o => o.text);
        expect(rest).to.deep.equal([...rest].sort((a, b) => a.localeCompare(b)));
      });
      cy.get("#shipping-country option[value='BT']").should("have.text", "Bhutan");
      cy.get("#shipping-country option[value='AE']").should("have.text", "United Arab Emirates");
    });

    it("uses the same name in the Shipping to line", () => {
      cy.get("#shipping-country").select("BT");
      cy.wait("@calculateShipping");
      cy.get("#shipping-country-text").should("have.text", "Shipping to Bhutan");
    });

    [
      [
        "the API's SHIPPING_UNAVAILABLE code",
        200,
        { code: "SHIPPING_UNAVAILABLE", message: "Sorry, this can't ship to Bhutan right now." },
      ],
      ["SHIPPING_UNAVAILABLE on an error status", 422, { code: "SHIPPING_UNAVAILABLE", error: "Unavailable" }],
      ["Printful: can't ship", 400, { error: "We can't ship to this address." }],
      ["Printful: can’t ship (curly apostrophe)", 400, { error: "Sorry, we can’t ship to this destination." }],
      ["Printful: not possible", 400, { error: "Shipping to this destination is not possible." }],
      ["Printful: carrier restrictions", 400, { error: "This item can't be delivered due to carrier restrictions." }],
    ].forEach(([label, statusCode, body]) => {
      it(`blocks checkout with the can't-ship message for ${label}`, () => {
        cy.intercept("POST", "**/api/calculate-shipping", req => {
          if (req.body.country === "BT") req.reply({ statusCode, body });
        }).as("unavailable");
        cy.intercept("POST", "**/api/create-checkout-session", { statusCode: 200, body: { url: "/" } }).as(
          "createSession"
        );
        cy.acceptTerms();
        cy.get("#shipping-country").select("BT");
        cy.wait("@unavailable");
        cy.get("[data-testid='shipping-estimate']").should("have.text", "We can't ship to this country.");
        cy.get("[data-testid='shipping-unavailable']").should("be.visible").and("contain", "We can't ship to Bhutan");
        cy.get("#checkout-btn").should("be.disabled");
        cy.get("@createSession.all").should("have.length", 0);
      });
    });
  });

  describe("Item row on phones", () => {
    [320, 375, 393, 430].forEach(width => {
      it(`keeps price, stepper, line total and bin on one line at ${width}px`, () => {
        cy.viewport(width, 800);
        // A $50 hoodie x 10 gives the widest realistic line total ($500.00)
        cy.visitWith("/store/cart.html", {
          cart: [{ productKey: "product_492437437", color: "Black", size: "L", quantity: 10 }],
        });
        cy.get("[data-testid='cart-item']").should("be.visible");
        cy.document().should(doc => {
          const row = doc.querySelector(".cart-item-qty-row");
          const parts = [
            ...row.querySelectorAll(
              "[data-testid='item-price'], .cart-qty-btn, [data-testid='quantity-input'], [data-testid='item-line-total'], [data-testid='remove-item']"
            ),
          ];
          expect(parts, "row parts").to.have.length(6);
          const rowRect = row.getBoundingClientRect();
          const mids = parts.map(p => {
            const r = p.getBoundingClientRect();
            return r.top + r.height / 2;
          });
          expect(Math.max(...mids) - Math.min(...mids), "one line").to.be.below(4);
          parts.forEach(p =>
            expect(p.getBoundingClientRect().right, "inside the row").to.be.at.most(rowRect.right + 0.5)
          );
          expect(row.scrollWidth, "row content fits").to.be.at.most(row.clientWidth + 1);
          [...row.querySelectorAll(".cart-qty-btn, [data-testid='remove-item']")].forEach(b => {
            const r = b.getBoundingClientRect();
            expect(Math.min(r.width, r.height), "tap target").to.be.at.least(36);
          });
          expect(doc.documentElement.scrollWidth, "no horizontal scroll").to.be.at.most(
            doc.documentElement.clientWidth + 1
          );
        });
        cy.get("[data-testid='item-line-total']").should("have.text", "$500.00");
        // The stepper still works
        cy.get(".cart-qty-btn").first().click();
        cy.get("[data-testid='quantity-input']").should("have.value", "9");
      });
    });
  });

  describe("Checkout button state", () => {
    const COUNTRY_MESSAGE = "Choose a shipping country";
    const TERMS_MESSAGE = "Please tick to agree to the terms";

    beforeEach(() => {
      cy.intercept("POST", "**/api/create-checkout-session", {
        statusCode: 200,
        body: { url: "/store/success.html?session_id=cs_test_inline" },
      }).as("createSession");
      cy.intercept("GET", "**/api/order-details*", { statusCode: 404, body: {} });
    });

    [
      ["phone", 375, 667],
      ["desktop", 1280, 800],
    ].forEach(([device, width, height]) => {
      it(`flags a missing country and unticked terms next to the fields on ${device} (${width}px)`, () => {
        cy.viewport(width, height);
        cy.visitWith("/store/cart.html", { cart: [{ ...TEE, quantity: 1 }], locale: "en" });
        cy.get("#shipping-country option").should("have.length.greaterThan", 1);
        // Not greyed out: clicking explains what's missing instead
        cy.get("#checkout-btn").should("not.be.disabled").and("contain", "Proceed to Checkout");
        cy.get("#checkout-hint-text").should("not.exist");
        cy.get("[data-testid='country-error']").should("not.be.visible");
        cy.get("[data-testid='terms-error']").should("not.be.visible");

        cy.get("#checkout-btn").click();
        cy.get("@createSession.all").should("have.length", 0);
        cy.get("#checkout-error").should("not.be.visible");

        // Country first: message right under the dropdown, accent outline, focused
        cy.get("[data-testid='country-error']")
          .should("be.visible")
          .and("have.text", COUNTRY_MESSAGE)
          .and("have.attr", "aria-live", "polite");
        cy.get("#shipping-country")
          .should("have.focus")
          .and("have.attr", "aria-invalid", "true")
          .and("have.attr", "aria-describedby", "country-error");
        cy.accentRgb().then(accent => {
          cy.get("#shipping-country")
            .should("have.css", "outline-color", accent)
            .and("have.css", "border-color", accent);
        });
        // Message text uses the lighter --accent-hover for contrast on the dark panel
        cy.document().then(doc => {
          const probe = doc.createElement("span");
          probe.style.color = "var(--accent-hover)";
          doc.body.appendChild(probe);
          const accentHover = getComputedStyle(probe).color;
          probe.remove();
          expect(accentHover, "--accent-hover").to.match(/^rgb\(/);
          cy.get("[data-testid='country-error']").should("have.css", "color", accentHover);
          cy.get("[data-testid='terms-error']").should("have.css", "color", accentHover);
        });
        cy.get("#shipping-country").then($select => {
          cy.get("[data-testid='country-error']").should($msg => {
            const select = $select[0].getBoundingClientRect();
            const msg = $msg[0].getBoundingClientRect();
            expect(msg.top - select.bottom, "message directly under the dropdown").to.be.within(0, 16);
          });
        });
        // Terms too, under the checkbox
        cy.get("[data-testid='terms-error']").should("be.visible").and("have.text", TERMS_MESSAGE);
        cy.get("#terms-checkbox")
          .should("have.attr", "aria-invalid", "true")
          .and("have.attr", "aria-describedby", "terms-error");
        cy.document().should(doc =>
          expect(doc.documentElement.scrollWidth).to.be.at.most(doc.documentElement.clientWidth + 1)
        );

        // Fixing the country clears only its message
        cy.get("#shipping-country").select("US");
        cy.get("[data-testid='country-error']").should("be.empty").and("not.be.visible");
        cy.get("#shipping-country").should("not.have.attr", "aria-invalid");
        cy.get("[data-testid='terms-error']").should("have.text", TERMS_MESSAGE);

        // Now only the terms are missing: the checkbox is the first problem and gets focus
        cy.get("#checkout-btn").click();
        cy.get("@createSession.all").should("have.length", 0);
        cy.get("#terms-checkbox").should("have.focus");
        cy.get("[data-testid='country-error']").should("be.empty");

        cy.acceptTerms();
        cy.get("[data-testid='terms-error']").should("be.empty").and("not.be.visible");
        cy.get("#terms-checkbox").should("not.have.attr", "aria-invalid");

        cy.get("#checkout-btn").click();
        cy.wait("@createSession").its("request.body.country").should("eq", "US");
      });
    });

    it("flags only the terms when the country is already known", () => {
      cy.visitWith("/store/cart.html", { cart: [{ ...TEE, quantity: 1 }], locale: "en-US" });
      cy.get("#shipping-country-text").should("have.text", "Shipping to United States");
      cy.get("#checkout-btn").click();
      cy.get("[data-testid='terms-error']").should("have.text", TERMS_MESSAGE);
      cy.get("#terms-checkbox").should("have.focus");
      cy.get("[data-testid='country-error']").should("be.empty");
      cy.get("@createSession.all").should("have.length", 0);
    });

    it("links the terms checkbox to the Terms & Conditions and Privacy Policy", () => {
      cy.visitWith("/store/cart.html", { cart: [{ ...TEE, quantity: 1 }] });
      cy.get("label[for='terms-checkbox'] a[href='../legal/terms-and-conditions.html']").should(
        "have.attr",
        "target",
        "_blank"
      );
      cy.get("label[for='terms-checkbox'] a[href='../legal/privacy-policy.html']").should("exist");
    });
  });

  describe("API base URL (api-config.js)", () => {
    afterEach(() => {
      cy.window().then(win => win.sessionStorage.removeItem("apiTarget"));
    });

    it("defaults to the staging API on localhost", () => {
      const expectedApi = "https://api-staging.kickedoutofthesky.com";

      cy.visitWith("/store/cart.html", {
        cart: [{ ...TEE, quantity: 1 }],
        onBeforeLoad: win => win.sessionStorage.removeItem("apiTarget"),
      });
      cy.window().its("__API_URL__").should("eq", expectedApi);

      pickCountry("US");
      cy.wait("@calculateShipping").its("request.url").should("eq", `${expectedApi}/api/calculate-shipping`);
    });

    it("honours the ?api= override and remembers it for the session", () => {
      cy.visitWith("/store/cart.html?api=local", { cart: [{ ...TEE, quantity: 1 }] });
      cy.window().its("__API_URL__").should("eq", "http://localhost:3001");
      cy.window().its("sessionStorage").invoke("getItem", "apiTarget").should("eq", "local");

      cy.visitWith("/store/cart.html", { cart: [{ ...TEE, quantity: 1 }] });
      cy.window().its("__API_URL__").should("eq", "http://localhost:3001");

      cy.visitWith("/store/cart.html?api=prod", { cart: [{ ...TEE, quantity: 1 }] });
      cy.window().its("__API_URL__").should("eq", "https://api.kickedoutofthesky.com");
    });
  });
});
