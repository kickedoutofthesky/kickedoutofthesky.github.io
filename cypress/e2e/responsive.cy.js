/* eslint-disable no-undef */

// Layout checks at phone, tablet and desktop widths.

const CART = [{ productKey: "product_421296994", color: "Black", size: "M", quantity: 1 }];

const VIEWPORTS = [
  { name: "mobile", width: 375, height: 667, gridColumns: 1, twoColumnSummary: false },
  { name: "tablet", width: 768, height: 1024, gridColumns: 2, twoColumnSummary: false },
  { name: "desktop", width: 1280, height: 800, gridColumns: 3, twoColumnSummary: true },
];

const PAGES = [
  { path: "/", ready: "#navbarMain" },
  { path: "/store/", ready: "[data-testid='product-card']" },
  { path: "/store/product.html?key=product_421296994", ready: "[data-testid='product-title']" },
  { path: "/store/cart.html", ready: "[data-testid='cart-item']" },
  { path: "/store/order-status.html", ready: "#search-form" },
  { path: "/legal/privacy-policy.html", ready: "#navbarMain" },
];

function expectNoHorizontalOverflow(label = "page") {
  cy.document().should(doc => {
    expect(doc.documentElement.scrollWidth, `${label} scroll width`).to.be.at.most(doc.documentElement.clientWidth + 1);
  });
}

function columnCount($cards) {
  return new Set([...$cards].map(card => Math.round(card.getBoundingClientRect().left))).size;
}

describe("Responsive layout", () => {
  VIEWPORTS.forEach(viewport => {
    describe(`${viewport.name} (${viewport.width}x${viewport.height})`, () => {
      beforeEach(() => {
        cy.viewport(viewport.width, viewport.height);
      });

      it("renders every main page without horizontal scrolling", () => {
        PAGES.forEach(({ path, ready }) => {
          cy.visitWith(path, { cart: CART });
          cy.get(ready).should("be.visible");
          expectNoHorizontalOverflow(path);
        });
      });

      it(`shows the product grid in ${viewport.gridColumns}${viewport.gridColumns === 3 ? "+" : ""} column(s)`, () => {
        cy.visitWith("/store/");
        cy.get("[data-testid='product-card']")
          .should("have.length.greaterThan", 4)
          .then($cards => {
            const columns = columnCount($cards.slice(0, 8));
            if (viewport.gridColumns === 3) {
              expect(columns).to.be.at.least(3);
            } else {
              expect(columns).to.eq(viewport.gridColumns);
            }
          });
      });

      it("keeps the product form and cart controls usable", () => {
        cy.visitWith("/store/product.html?key=product_421296994");
        ["[data-testid='color-select']", "[data-testid='size-select']", "#quantity", "#add-to-cart-btn"].forEach(
          sel => {
            cy.get(sel)
              .should("be.visible")
              .then($el => expect($el[0].getBoundingClientRect().right).to.be.at.most(viewport.width));
          }
        );
        cy.chooseVariant({ size: "M" });
        cy.get("#add-to-cart-btn").click();

        cy.location("pathname").should("eq", "/store/cart.html");
        cy.get("[data-testid='cart-item']").should("be.visible");
        cy.get(".cart-qty-btn").last().click();
        cy.get("[data-testid='quantity-input']").should("have.value", "2");
        cy.selectShippingCountry("US");
        cy.acceptTerms();
        cy.get("#checkout-btn").should("be.visible").and("not.be.disabled");
      });

      it(`lays out the order confirmation in ${viewport.twoColumnSummary ? "two columns" : "one column"}`, () => {
        cy.intercept("GET", "**/api/order-details?session_id=*", {
          statusCode: 200,
          body: {
            customer: { name: "Jane Fan", email: "jane@example.com" },
            shippingAddress: { line1: "1 Main St", city: "Austin", country: "US" },
            lineItems: [{ name: "Unisex Tee w/ Text - Black / M", quantity: 1, unitPrice: 2500, amount: 2500 }],
            orderSummary: { subtotal: 2500, shipping: 999, tax: 0, total: 3499 },
          },
        }).as("orderDetails");
        cy.visitWith("/store/success.html?session_id=cs_test_layout");
        cy.wait("@orderDetails");

        cy.get("#order-section").should("be.visible");
        cy.get("#customer-section").should("be.visible");
        expectNoHorizontalOverflow();
        cy.get("#order-section").then($order => {
          cy.get("#customer-section").should($customer => {
            const order = $order[0].getBoundingClientRect();
            const customer = $customer[0].getBoundingClientRect();
            if (viewport.twoColumnSummary) {
              expect(customer.left).to.be.greaterThan(order.right - 1);
            } else {
              expect(customer.top).to.be.at.least(order.bottom - 1);
            }
          });
        });
      });
    });
  });
});

describe("Store header", () => {
  const STORE_PAGES = [
    { path: "/store/", ready: "[data-testid='product-card']" },
    { path: "/store/product.html?key=product_421296994", ready: "[data-testid='product-title']" },
    { path: "/store/cart.html", ready: "[data-testid='cart-item']" },
    { path: "/store/order-status.html", ready: "#search-form" },
    { path: "/store/success.html?session_id=cs_test_header", ready: "#order-section" },
  ];

  [320, 375, 390, 1440].forEach(width => {
    it(`fits without overflow, clipping or wrapped links at ${width}px`, () => {
      cy.viewport(width, 800);
      cy.intercept("GET", "**/api/order-details?session_id=*", {
        statusCode: 200,
        body: {
          customer: { name: "Jane Fan", email: "jane@example.com" },
          shippingAddress: { line1: "1 Main St", city: "Austin", country: "US" },
          lineItems: [{ name: "Unisex Tee w/ Text - Black / M", quantity: 1, unitPrice: 2500, amount: 2500 }],
          orderSummary: { subtotal: 2500, shipping: 999, tax: 0, total: 3499 },
        },
      });
      STORE_PAGES.forEach(({ path, ready }) => {
        cy.visitWith(path, { cart: CART });
        cy.get(ready).should("be.visible");
        expectNoHorizontalOverflow(path);
        cy.get("#navbarMain .nav-link").should("have.length", 3);
        cy.get("#navbarMain .nav-link, #navbarMain img.brand").each($el => {
          const rect = $el[0].getBoundingClientRect();
          expect(rect.left, `${path} left`).to.be.at.least(0);
          expect(rect.right, `${path} right`).to.be.at.most(width);
        });
        cy.get("#navbarMain .nav-link:visible").each($link => {
          const lineHeight = parseFloat(getComputedStyle($link[0]).lineHeight) || 24;
          expect($link[0].getBoundingClientRect().height, `${path} link on one line`).to.be.below(lineHeight * 1.8);
        });
        if (width < 768) {
          // Phones: one row with logo, Cart icon and hamburger; Merch and Orders move into the menu
          cy.get("#navbarMain .nav-link:visible").should("have.length", 1);
          cy.get("#storeMenuToggle").should("be.visible");
          cy.get("#navbarMain").should($nav => expect($nav[0].offsetHeight, `${path} navbar height`).to.be.below(80));
        } else {
          cy.get("#storeMenuToggle").should("not.be.visible");
          cy.get("#navbarMain .nav-link:visible").should("have.length", 3);
        }
      });
    });
  });

  it("keeps the category filter directly under the header", () => {
    cy.viewport(375, 800);
    cy.visitWith("/store/");
    cy.get("[data-testid='product-card']").should("be.visible");
    cy.get("#navbarMain").then($nav => {
      cy.get("#category-filter").should("have.css", "top", `${$nav[0].offsetHeight}px`);
    });
  });
});

describe("Layout at every width", () => {
  const LEGAL = [
    "accessibility-statement",
    "contact",
    "cookie-policy",
    "copyright-notice",
    "disclaimer",
    "privacy-policy",
    "shipping-policy",
    "terms-and-conditions",
  ].map(page => `/legal/${page}.html`);
  const ALL_PAGES = [
    "/",
    "/store/",
    "/store/product.html?key=product_421296994",
    "/store/cart.html",
    "/store/order-status.html",
    "/store/success.html?session_id=cs_test_layout",
    "/betterpartofme/",
    "/listen/",
    "/poppunkbangers/",
    "/404.html",
    ...LEGAL,
  ];

  // Number of text lines an element's content wraps onto
  const textLines = el => {
    const range = el.ownerDocument.createRange();
    range.selectNodeContents(el);
    const rows = [];
    [...range.getClientRects()]
      .filter(r => r.width > 0 && r.height > 0)
      .map(r => Math.round(r.top + r.height / 2))
      .sort((a, b) => a - b)
      .forEach(mid => {
        if (!rows.length || mid - rows[rows.length - 1] > 6) rows.push(mid);
      });
    return rows.length;
  };
  const expectOneLine = ($els, label) =>
    [...$els].forEach(el => expect(textLines(el), `${label}: "${el.textContent.trim()}"`).to.eq(1));

  [320, 375, 768, 1440].forEach(width => {
    it(`no page scrolls sideways at ${width}px`, () => {
      cy.viewport(width, 800);
      cy.intercept("GET", "**/api/order-details*", { statusCode: 404, body: {} });
      ALL_PAGES.forEach(path => {
        cy.visitWith(path, { cart: CART });
        cy.get("body").should("be.visible");
        expectNoHorizontalOverflow(path);
      });
    });
  });

  [320, 375].forEach(width => {
    it(`keeps product, cart and release buttons on one line at ${width}px`, () => {
      cy.viewport(width, 800);

      cy.visitWith("/store/product.html?key=product_421296994");
      cy.get("[data-testid='product-title']").should("be.visible");
      cy.get(".product-nav-buttons .btn")
        .should("have.length", 2)
        .then($btns => {
          expectOneLine($btns, "product button");
          // Stacked full width on phones
          expect($btns[1].getBoundingClientRect().top).to.be.greaterThan($btns[0].getBoundingClientRect().bottom - 1);
        });

      cy.visitWith("/store/cart.html", { cart: CART });
      cy.get("[data-testid='cart-item']").should("be.visible");
      cy.get("#checkout-btn, .cart-action-btn")
        .should("have.length", 2)
        .then($btns => expectOneLine($btns, "cart button"));

      cy.visitWith("/");
      cy.get(".release .btn-row").should("have.length.at.least", 1);
      cy.get(".release .btn-row").each($row => {
        const btns = [...$row[0].children];
        expect(btns, "four release buttons").to.have.length(4);
        expect(new Set(btns.map(b => Math.round(b.getBoundingClientRect().top))).size, "2x2 grid").to.eq(2);
        expect(new Set(btns.map(b => Math.round(b.getBoundingClientRect().width))).size, "equal widths").to.eq(1);
        expectOneLine(btns, "release button");
      });
    });
  });

  it("shows the Out now releases two per row at 768px", () => {
    cy.viewport(768, 1024);
    cy.visitWith("/");
    cy.get(".release").then($cards => {
      const tops = [...$cards].map(c => Math.round(c.getBoundingClientRect().top));
      expect(tops[0]).to.eq(tops[1]);
      expect(tops[2]).to.be.greaterThan(tops[0]);
    });
  });

  it("lays the store/legal header out in one row on phones: logo left, Cart and hamburger right", () => {
    cy.viewport(320, 640);
    ["/store/cart.html", "/legal/contact.html", "/store/order-status.html"].forEach(path => {
      cy.visitWith(path);
      cy.get("#navbarMain img.brand").should($img => {
        const logo = $img[0].getBoundingClientRect();
        const toggle = $img[0].ownerDocument.getElementById("storeMenuToggle").getBoundingClientRect();
        const cart = $img[0].ownerDocument.querySelector("#navbarMain .nav-cart .nav-link").getBoundingClientRect();
        const contentWidth = $img[0].ownerDocument.documentElement.clientWidth;
        expect(logo.left, `${path} logo left`).to.be.within(16, 24);
        expect(logo.right, `${path} logo before Cart`).to.be.at.most(cart.left);
        expect(cart.right, `${path} Cart before hamburger`).to.be.at.most(toggle.left + 1);
        expect(toggle.right, `${path} hamburger inside the screen`).to.be.at.most(contentWidth);
        expect(Math.abs(logo.top - toggle.top), `${path} one row`).to.be.below(toggle.height);
      });
    });
  });

  it("opens the phone menu over the page without moving the category bar, and closes it again", () => {
    cy.viewport(375, 800);
    cy.visitWith("/store/");
    cy.get("[data-testid='product-card']").should("be.visible");
    cy.get("#storeNav").should("not.be.visible");
    cy.get("#category-filter").then($filter => {
      const top = $filter[0].getBoundingClientRect().top;
      cy.get("#storeMenuToggle").click().should("have.attr", "aria-expanded", "true");
      cy.get("#storeNav a").then($links => {
        expect([...$links].map(a => a.textContent.trim())).to.deep.equal([
          "Music",
          "Videos",
          "Merch",
          "Orders",
          "Contact",
        ]);
      });
      cy.get("#category-filter").should($f => expect($f[0].getBoundingClientRect().top).to.eq(top));
    });
    cy.get("body").type("{esc}");
    cy.get("#storeNav").should("not.be.visible");
    cy.get("#storeMenuToggle").should("have.attr", "aria-expanded", "false");
  });

  it("left-aligns legal section headings", () => {
    cy.visitWith("/legal/privacy-policy.html");
    cy.get("h2").first().should("have.css", "text-align", "left");
  });
});
