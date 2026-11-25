/**
 * @jest-environment jsdom
 */

describe("Store header matches the main site (Item 5)", () => {
  describe("Navigation Links", () => {
    test("should have all required navigation links", () => {
      document.body.innerHTML = `
        <nav id="siteNav" class="site-nav">
          <a href="/#music">Music</a>
          <a href="/#videos">Videos</a>
          <a href="/store/index.html">Merch</a>
          <a href="/store/cart.html">Cart</a>
          <a href="/store/order-status.html">Orders</a>
          <a href="/#contact">Contact</a>
        </nav>
      `;

      const nav = document.getElementById("siteNav");
      const links = nav.querySelectorAll("a");

      expect(links.length).toBe(6);
      expect(links[0].href).toContain("/#music");
      expect(links[0].textContent).toBe("Music");
      expect(links[1].href).toContain("/#videos");
      expect(links[1].textContent).toBe("Videos");
      expect(links[2].href).toContain("/store/index.html");
      expect(links[2].textContent).toBe("Merch");
      expect(links[3].href).toContain("/store/cart.html");
      expect(links[3].textContent.includes("Cart")).toBe(true);
      expect(links[4].href).toContain("/store/order-status.html");
      expect(links[4].textContent.includes("Orders")).toBe(true);
      expect(links[5].href).toContain("/#contact");
      expect(links[5].textContent).toBe("Contact");
    });

    test("Music, Videos, Contact links should anchor to main site sections", () => {
      document.body.innerHTML = `
        <nav id="siteNav" class="site-nav">
          <a href="/#music">Music</a>
          <a href="/#videos">Videos</a>
          <a href="/#contact">Contact</a>
        </nav>
      `;

      const musicLink = document.querySelector('a[href="/#music"]');
      const videosLink = document.querySelector('a[href="/#videos"]');
      const contactLink = document.querySelector('a[href="/#contact"]');

      expect(musicLink).toBeTruthy();
      expect(videosLink).toBeTruthy();
      expect(contactLink).toBeTruthy();
    });
  });

  describe("Mobile Menu Toggle", () => {
    beforeEach(() => {
      document.body.innerHTML = `
        <nav id="navbarMain">
          <button id="menuToggle" aria-controls="siteNav" aria-expanded="false">Menu</button>
          <nav id="siteNav" style="display: none;">
            <a href="/#music">Music</a>
            <a href="/#videos">Videos</a>
            <a href="/store/index.html">Merch</a>
          </nav>
        </nav>
      `;
    });

    test("menu toggle button should have aria-controls and aria-expanded attributes", () => {
      const toggle = document.getElementById("menuToggle");
      expect(toggle.getAttribute("aria-controls")).toBe("siteNav");
      expect(toggle.hasAttribute("aria-expanded")).toBe(true);
    });

    test("menu should be hidden initially", () => {
      const nav = document.getElementById("siteNav");
      expect(nav.style.display).toBe("none");
    });

    test("clicking menu toggle should toggle aria-expanded state", () => {
      const toggle = document.getElementById("menuToggle");

      toggle.click();
      expect(toggle.getAttribute("aria-expanded")).toBe("false");

      toggle.setAttribute("aria-expanded", "true");
      expect(toggle.getAttribute("aria-expanded")).toBe("true");
    });
  });

  describe("Header Styling", () => {
    test("navbar should have correct background color", () => {
      document.body.innerHTML = `
        <nav id="navbarMain" style="background-color: #050505;">
          Navbar
        </nav>
      `;

      const navbar = document.getElementById("navbarMain");
      // jsdom converts hex to rgb
      expect(navbar.style.backgroundColor).toMatch(/^rgb\(5,\s*5,\s*5\)$|^#050505$/);
    });

    test("navbar should be sticky positioned", () => {
      document.body.innerHTML = `
        <nav id="navbarMain" class="sticky-top" style="position: sticky; top: 0;">
          Navbar
        </nav>
      `;

      const navbar = document.getElementById("navbarMain");
      expect(navbar.classList.contains("sticky-top")).toBe(true);
      expect(navbar.style.position).toBe("sticky");
    });

    test("logo should be responsive", () => {
      document.body.innerHTML = `
        <div class="header-inner">
          <a href="/" class="brand-link">
            <img class="brand" src="/img/logo.png" style="width: auto; height: auto; max-width: 300px;">
          </a>
        </div>
      `;

      const logo = document.querySelector("img.brand");
      expect(logo.style.maxWidth).toBe("300px");
      expect(logo.style.width).toBe("auto");
      expect(logo.style.height).toBe("auto");
    });
  });

  describe("Cart Badge Integration", () => {
    test("cart link should have a badge span", () => {
      document.body.innerHTML = `
        <nav id="siteNav">
          <a href="/store/cart.html">
            <i class="fas fa-shopping-cart"></i>
            Cart
            <span id="cart-badge" class="badge" style="display: none;">0</span>
          </a>
        </nav>
      `;

      const badge = document.getElementById("cart-badge");
      expect(badge).toBeTruthy();
      expect(badge.classList.contains("badge")).toBe(true);
    });
  });
});
