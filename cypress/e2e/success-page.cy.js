/* eslint-disable no-undef */

// Order confirmation page (store/success.html): GET /api/order-details?session_id=cs_...

const SESSION_ID = "cs_test_success_123";
const CART = [{ productKey: "product_421296994", color: "Black", size: "S", quantity: 1 }];

const ORDER_DETAILS = {
  orderId: "cs_test_success_123",
  printfulOrderId: "123456789",
  customer: { name: "John Doe", email: "john@example.com", phone: "+1234567890" },
  shippingAddress: {
    name: "John Doe",
    line1: "123 Main St",
    line2: "Apt 4",
    city: "New York",
    state: "NY",
    postal_code: "10001",
    country: "US",
  },
  shippingMethod: "Standard Shipping",
  lineItems: [
    { name: "Unisex Tee w/ Text - Black / S", quantity: 2, unitPrice: 2500, amount: 5000 },
    { name: "Unisex Hoodie w/ Text - Black / M", quantity: 1, unitPrice: 4500, amount: 4500 },
  ],
  orderSummary: { subtotal: 9500, shipping: 999, tax: 480, total: 10979 },
  currency: "USD",
};

function visitSuccess(query = `?session_id=${SESSION_ID}`) {
  cy.visitWith(`/store/success.html${query}`, {
    cart: CART,
    onBeforeLoad: win => win.localStorage.setItem("selectedShippingCountry", "US"),
  });
}

describe("Success page", () => {
  it("uses the same shared navbar as the other store pages", () => {
    // Measure only once the logo has loaded; before that its height is 0 and the comparison is a race
    const navSummary = () =>
      cy
        .get("#navbarMain img.header-logo")
        .should($img => expect($img[0].complete && $img[0].naturalWidth, "logo loaded").to.be.greaterThan(0))
        .then(() =>
          cy.get("#navbarMain").then($nav => ({
            links: [...$nav.find("#siteNav a, .header-cart")].map(a => a.getAttribute("href")),
            homeLabel: $nav.find("a[aria-label]").attr("aria-label"),
            logoHeight: Math.round($nav.find("img.header-logo")[0].getBoundingClientRect().height),
          }))
        );

    cy.visitWith("/store/cart.html", { cart: CART });
    cy.get("#navbarMain").should("have.length", 1);
    navSummary().then(cartNav => {
      cy.intercept("GET", "/navbar.html*").as("sharedNavbar");
      cy.intercept("GET", "**/api/order-details?session_id=*", { statusCode: 200, body: ORDER_DETAILS });
      visitSuccess();
      cy.wait("@sharedNavbar");
      cy.get("#navbarMain").should("have.length", 1);
      navSummary().should("deep.equal", cartNav);
    });
  });

  it("shows the catalog display name when Stripe sends a Printful-style title", () => {
    cy.intercept("GET", "**/api/order-details?session_id=*", {
      statusCode: 200,
      body: {
        ...ORDER_DETAILS,
        lineItems: [{ name: "Unisex Tee w/ Text - Black / S", quantity: 1, unitPrice: 2500, amount: 2500 }],
      },
    });
    visitSuccess();
    cy.get("#order-items > div")
      .should("have.length", 1)
      .first()
      .should("contain", "Text Tee")
      .and("not.contain", "Unisex Tee")
      .find("img")
      .shouldShowImage("Unisex Tee w Text - Front - Black.jpg");
  });

  it("finds the product image when Stripe sends the catalog display name", () => {
    cy.intercept("GET", "**/api/order-details?session_id=*", {
      statusCode: 200,
      body: {
        ...ORDER_DETAILS,
        lineItems: [{ name: "Text Tee - Black / S", quantity: 1, unitPrice: 2500, amount: 2500 }],
      },
    });
    visitSuccess();
    cy.get("#order-items img")
      .should("have.attr", "alt", "Text Tee")
      .shouldShowImage("Unisex Tee w Text - Front - Black.jpg");
  });

  it("leaves out the order number block when the API returns none", () => {
    const { printfulOrderId, ...withoutId } = ORDER_DETAILS;
    cy.intercept("GET", "**/api/order-details?session_id=*", { statusCode: 200, body: withoutId }).as("orderDetails");
    visitSuccess();
    cy.wait("@orderDetails");
    cy.get("#order-section").should("be.visible");
    cy.get("#order-number-block").should("not.be.visible");
  });

  it("never shows the Stripe session id as the order number", () => {
    const { printfulOrderId, ...stripeOnly } = ORDER_DETAILS;
    cy.intercept("GET", "**/api/order-details?session_id=*", { statusCode: 200, body: stripeOnly }).as("orderDetails");
    visitSuccess();
    cy.wait("@orderDetails");
    cy.get("#order-section").should("be.visible");
    cy.get("#order-number-block").should("not.be.visible");
    cy.contains("cs_test_success_123").should("not.exist");
  });

  it("hides the order number when printfulOrderId is not numeric", () => {
    cy.intercept("GET", "**/api/order-details?session_id=*", {
      statusCode: 200,
      body: { ...ORDER_DETAILS, printfulOrderId: "ord_123456" },
    }).as("orderDetails");
    visitSuccess();
    cy.wait("@orderDetails");
    cy.get("#order-number-block").should("not.be.visible");
  });

  it("hides the Tax line when no tax was charged", () => {
    cy.intercept("GET", "**/api/order-details?session_id=*", {
      statusCode: 200,
      body: { ...ORDER_DETAILS, orderSummary: { ...ORDER_DETAILS.orderSummary, tax: 0, total: 10499 } },
    }).as("orderDetails");
    visitSuccess();
    cy.wait("@orderDetails");

    cy.get("#summary-total").should("have.text", "$104.99");
    cy.get("#summary-tax-row").should("not.be.visible");
    cy.get("#summary-subtotal").should("be.visible");
    cy.get("#summary-shipping").should("be.visible");
  });

  describe("With order details", () => {
    beforeEach(() => {
      cy.intercept("GET", "**/api/order-details?session_id=*", { statusCode: 200, body: ORDER_DETAILS }).as(
        "orderDetails"
      );
      visitSuccess();
      cy.wait("@orderDetails").its("request.url").should("include", `session_id=${SESSION_ID}`);
    });

    it("shows the confirmation heading and hides the loading indicator", () => {
      cy.contains("h1", "Order Successful").should("be.visible");
      cy.contains("Thank you for your purchase!").should("be.visible");
      cy.get("#loading-indicator").should("not.be.visible");
      cy.get("#order-section").should("be.visible");
    });

    it("lists each item with quantity, unit price, line total and product image", () => {
      cy.get("#order-items > div").should("have.length", 2);
      cy.get("#order-items > div")
        .eq(0)
        .should("contain", "Text Tee")
        .and("not.contain", "Unisex")
        .and("not.contain", "Black / S")
        .and("contain", "Qty: 2 × $25.00")
        .and("contain", "$50.00")
        .find("img")
        .should("have.attr", "alt", "Text Tee")
        .shouldShowImage("Unisex Tee w Text - Front - Black.jpg");
      cy.get("#order-items > div")
        .eq(1)
        .should("contain", "Qty: 1 × $45.00")
        .find("img")
        .should("have.attr", "alt", "Text Hoodie")
        .shouldShowImage();
      // Line totals use the cart's yellow
      cy.accentRgb().then(accent =>
        cy
          .get("#order-items > div")
          .eq(0)
          .contains("div", /^\$50\.00$/)
          .should("have.css", "color", accent)
      );
    });

    it("loads order images eagerly", () => {
      cy.get("#order-items img").should("have.length", 2).and("not.have.attr", "loading");
    });

    it("shows the order number in pink under the thank-you line", () => {
      cy.get("#order-number-block").should("be.visible").and("contain", "Order Number");
      cy.get("#order-number").should("have.text", "123456789");
      cy.accentRgb().then(accent => cy.get("#order-number").should("have.css", "color", accent));
    });

    it("shows the made-to-order callout above the items", () => {
      cy.get("#production-callout")
        .should("be.visible")
        .and("contain", "✓ Custom Made to Order")
        .and("contain", "Typical production time: 2-5 business days before shipping")
        .and("have.css", "border-left-width", "4px");
      cy.get("#production-callout").then($c =>
        cy
          .get("#order-items")
          .then($i => expect($c[0].getBoundingClientRect().top).to.be.lessThan($i[0].getBoundingClientRect().top))
      );
      cy.contains("What happens next").should("not.exist");
    });

    it("shows color, size and quantity on separate lines next to a white image square", () => {
      cy.get("#order-items > div")
        .eq(0)
        .within(() => {
          cy.contains("div", /^Color: Black$/).should("exist");
          cy.contains("div", /^Size: S$/).should("exist");
          cy.contains("div", /^Qty: 2 × \$25\.00$/).should("exist");
          cy.get(".order-item-image").should("have.css", "background-color", "rgb(255, 255, 255)");
        });
    });

    it("notes USD pricing and links duties/VAT to Shipping & Returns", () => {
      cy.get("#prices-note")
        .should("contain", "Prices in USD.")
        .and("contain", "charged on delivery.")
        .find("a")
        .should("contain.text", "import duties or VAT")
        .and("have.attr", "href", "../legal/shipping-policy.html#duties");
    });

    it("closes with tracking info, a contact link and the two buttons", () => {
      cy.get("#next-steps")
        .should("contain", "You'll get tracking info by email once your order ships.")
        .find("a[href='/#contact']")
        .should("have.text", "Contact us.");
      cy.get("#next-steps-actions a")
        .should("have.length", 2)
        .eq(0)
        .should("have.text", "Track your order")
        .and("have.attr", "href", "/store/order-status.html");
      cy.get("#next-steps-actions a")
        .eq(1)
        .should("have.text", "Continue shopping")
        .and("have.attr", "href", "/store/");
    });

    it("shows the order summary totals", () => {
      cy.get("#summary-subtotal").should("have.text", "$95.00");
      cy.get("#summary-shipping").should("have.text", "$9.99");
      cy.get("#summary-tax-row").should("be.visible");
      cy.get("#summary-tax").should("have.text", "$4.80");
      cy.get("#summary-total").should("have.text", "$109.79");
    });

    it("shows the customer, shipping address (with country name) and shipping method", () => {
      cy.get("#customer-section").should("be.visible");
      cy.get("#customer-name").should("have.text", "John Doe");
      cy.get("#customer-email").should("have.text", "john@example.com");
      cy.get("#customer-phone").should("have.text", "+1234567890");

      cy.get("#shipping-section").should("be.visible");
      cy.get("#shipping-address")
        .should("contain", "123 Main St")
        .and("contain", "Apt 4")
        .and("contain", "New York NY 10001")
        .and("contain", "United States");
      cy.get("#shipping-method").should("have.text", "Standard Shipping");
    });

    it("clears the cart and the saved shipping country", () => {
      cy.window().its("localStorage").invoke("getItem", "kots_cart").should("eq", "[]");
      cy.window().its("localStorage").invoke("getItem", "selectedShippingCountry").should("be.null");
      cy.get("[data-testid='cart-count']").should("not.be.visible");
    });
  });

  it("maps Stripe-style fields (description, amount_total, shippingDetails, customerDetails)", () => {
    cy.intercept("GET", "**/api/order-details?session_id=*", {
      statusCode: 200,
      body: {
        customerDetails: { name: "Ana Fan", email: "ana@example.com" },
        shippingDetails: {
          name: "Ana Fan",
          address: { line1: "10 Queen St", city: "Toronto", state: "ON", postal_code: "M5H", country: "CA" },
        },
        lineItems: [{ description: "Die-cut Sticker w/ Text - Satin / 3x3", quantity: 3, amount_total: 1650 }],
        orderSummary: { subtotal: 1650, shipping: 1500, tax: 0, total: 3150 },
      },
    }).as("orderDetails");

    visitSuccess();
    cy.wait("@orderDetails");

    cy.get("#order-items").should("contain", "Text Sticker").and("contain", "$16.50");
    cy.get("#customer-name").should("have.text", "Ana Fan");
    cy.get("#shipping-address").should("contain", "10 Queen St").and("contain", "Canada");
    cy.get("#summary-total").should("have.text", "$31.50");
  });

  it("shows the loading indicator while order details are fetched", () => {
    cy.intercept("GET", "**/api/order-details?session_id=*", {
      statusCode: 200,
      body: ORDER_DETAILS,
      delay: 1000,
    }).as("slowOrderDetails");

    visitSuccess();
    cy.get("#loading-indicator").should("be.visible").and("contain", "Loading your order details...");
    cy.wait("@slowOrderDetails");
    cy.get("#loading-indicator").should("not.be.visible");
  });

  it("shows 'Order not found' for an unknown session and keeps the cart", () => {
    cy.intercept("GET", "**/api/order-details?session_id=*", { statusCode: 404, body: { error: "Not found" } }).as(
      "orderDetails"
    );

    visitSuccess("?session_id=cs_test_unknown");
    cy.wait("@orderDetails");

    cy.contains("Order not found or payment incomplete").should("be.visible");
    cy.get("#order-section").should("not.be.visible");
    cy.get("#loading-indicator").should("not.be.visible");
    cy.window()
      .its("localStorage")
      .invoke("getItem", "kots_cart")
      .then(raw => expect(JSON.parse(raw)).to.have.length(1));
  });

  it("reassures the customer when the order-details API fails", () => {
    cy.intercept("GET", "**/api/order-details?session_id=*", { statusCode: 500, body: { error: "Server error" } }).as(
      "serverError"
    );
    visitSuccess();
    cy.wait("@serverError");
    cy.contains("Your order was placed successfully! Check your email").should("be.visible");
    cy.get("#loading-indicator").should("not.be.visible");

    cy.intercept("GET", "**/api/order-details?session_id=*", { forceNetworkError: true }).as("networkError");
    visitSuccess();
    cy.wait("@networkError");
    cy.contains("Your order was placed successfully! Check your email").should("be.visible");
  });

  it("shows a generic thank-you without calling the API when there is no session_id", () => {
    cy.intercept("GET", "**/api/order-details*", { statusCode: 200, body: ORDER_DETAILS }).as("orderDetails");

    visitSuccess("");
    cy.contains("h1", "Order Successful").should("be.visible");
    cy.get("#order-section").should("not.be.visible");
    cy.wait(500);
    cy.get("@orderDetails.all").should("have.length", 0);
  });
});
