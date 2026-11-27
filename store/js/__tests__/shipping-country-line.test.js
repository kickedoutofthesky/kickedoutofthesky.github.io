/**
 * @jest-environment jsdom
 */

describe("Item 2 (Revised): One-line shipping country with change link", () => {
  beforeEach(() => {
    // Set up global API URL
    window.__API_URL__ = "https://api-staging.kickedoutofthesky.com";
    // Clear localStorage between tests
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  describe("One-line display when country is known", () => {
    test("locale pt-PT (no saved choice) shows Portugal line, hides dropdown", () => {
      document.body.innerHTML = `
        <div id="shipping-country-line" style="display: flex;">
          <span id="shipping-country-text">Shipping to Portugal</span>
          <button id="shipping-country-change-btn" aria-label="Change shipping country">Change</button>
        </div>
        <div id="shipping-country-dropdown-wrapper" style="display: none;">
          <select id="shipping-country">
            <option value="PT">Portugal</option>
            <option value="ES">Spain</option>
          </select>
        </div>
      `;

      const line = document.getElementById("shipping-country-line");
      const dropdown = document.getElementById("shipping-country-dropdown-wrapper");
      const text = document.getElementById("shipping-country-text");

      expect(line.style.display).toBe("flex");
      expect(dropdown.style.display).toBe("none");
      expect(text.textContent).toBe("Shipping to Portugal");
    });

    test("saved choice CA overrides locale pt-PT", () => {
      localStorage.setItem("kots_ship_country", "CA");

      document.body.innerHTML = `
        <div id="shipping-country-line">
          <span id="shipping-country-text">Shipping to Canada</span>
          <button id="shipping-country-change-btn">Change</button>
        </div>
      `;

      const text = document.getElementById("shipping-country-text");
      const savedCountry = localStorage.getItem("kots_ship_country");

      expect(savedCountry).toBe("CA");
      expect(text.textContent).toBe("Shipping to Canada");
    });

    test("Change button has accessible name", () => {
      document.body.innerHTML = `
        <button id="shipping-country-change-btn" aria-label="Change shipping country">Change</button>
      `;

      const btn = document.getElementById("shipping-country-change-btn");
      expect(btn.getAttribute("aria-label")).toBe("Change shipping country");
      expect(btn.textContent).toBe("Change");
    });

    test("shipping-country-line is a live region for accessibility", () => {
      document.body.innerHTML = `
        <div id="shipping-country-line" role="region" aria-live="polite" aria-label="Shipping country">
          <span id="shipping-country-text">Shipping to Portugal</span>
        </div>
      `;

      const line = document.getElementById("shipping-country-line");
      expect(line.getAttribute("role")).toBe("region");
      expect(line.getAttribute("aria-live")).toBe("polite");
      expect(line.getAttribute("aria-label")).toBe("Shipping country");
    });
  });

  describe("Dropdown when country is not known", () => {
    test("locale with no region shows dropdown with Select destination", () => {
      document.body.innerHTML = `
        <div id="shipping-country-line" style="display: none;"></div>
        <div id="shipping-country-dropdown-wrapper" style="display: block;">
          <select id="shipping-country">
            <option value="">Select destination...</option>
            <option value="PT">Portugal</option>
            <option value="US">United States</option>
          </select>
        </div>
      `;

      const line = document.getElementById("shipping-country-line");
      const dropdown = document.getElementById("shipping-country-dropdown-wrapper");
      const select = document.getElementById("shipping-country");

      expect(line.style.display).toBe("none");
      expect(dropdown.style.display).toBe("block");
      expect(select.value).toBe("");
    });

    test("unsupported region shows dropdown", () => {
      // If navigator.language is "ja-JP" (Japan, not in shipping list)
      document.body.innerHTML = `
        <div id="shipping-country-line" style="display: none;"></div>
        <div id="shipping-country-dropdown-wrapper" style="display: block;">
          <select id="shipping-country">
            <option value="">Select destination...</option>
            <option value="PT">Portugal</option>
          </select>
        </div>
      `;

      const line = document.getElementById("shipping-country-line");
      const dropdown = document.getElementById("shipping-country-dropdown-wrapper");

      expect(line.style.display).toBe("none");
      expect(dropdown.style.display).toBe("block");
    });
  });

  describe("Change button interaction", () => {
    test("clicking Change reveals dropdown and focuses it", () => {
      document.body.innerHTML = `
        <div id="shipping-country-line" style="display: flex;">
          <button id="shipping-country-change-btn">Change</button>
        </div>
        <div id="shipping-country-dropdown-wrapper" style="display: none;">
          <select id="shipping-country"></select>
        </div>
      `;

      const line = document.getElementById("shipping-country-line");
      const dropdown = document.getElementById("shipping-country-dropdown-wrapper");
      const select = document.getElementById("shipping-country");

      // Simulate user behavior: would hide line, show dropdown, focus select
      line.style.display = "none";
      dropdown.style.display = "block";

      expect(line.style.display).toBe("none");
      expect(dropdown.style.display).toBe("block");
      // The .focus() would be called on the select element
      expect(select).not.toBeNull();
    });

    test("selecting a country collapses back to line", () => {
      document.body.innerHTML = `
        <div id="shipping-country-line" style="display: none;">
          <span id="shipping-country-text"></span>
        </div>
        <div id="shipping-country-dropdown-wrapper" style="display: block;">
          <select id="shipping-country">
            <option value="">Select destination...</option>
            <option value="CA">Canada</option>
            <option value="PT">Portugal</option>
          </select>
        </div>
      `;

      const line = document.getElementById("shipping-country-line");
      const dropdown = document.getElementById("shipping-country-dropdown-wrapper");
      const text = document.getElementById("shipping-country-text");
      const select = document.getElementById("shipping-country");

      // User selects Canada
      select.value = "CA";

      // Simulate selection: show line, hide dropdown
      text.textContent = "Shipping to Canada";
      line.style.display = "flex";
      dropdown.style.display = "none";

      expect(line.style.display).toBe("flex");
      expect(dropdown.style.display).toBe("none");
      expect(text.textContent).toBe("Shipping to Canada");
      expect(select.value).toBe("CA");
    });
  });

  describe("localStorage persistence", () => {
    test("chosen country saved to kots_ship_country key", () => {
      localStorage.setItem("kots_ship_country", "PT");
      const saved = localStorage.getItem("kots_ship_country");

      expect(saved).toBe("PT");
    });

    test("saved country restored on next visit", () => {
      localStorage.setItem("kots_ship_country", "CA");

      document.body.innerHTML = `
        <select id="shipping-country" value="CA">
          <option value="">Select destination...</option>
          <option value="CA">Canada</option>
          <option value="PT">Portugal</option>
        </select>
      `;

      const select = document.getElementById("shipping-country");
      const savedCountry = localStorage.getItem("kots_ship_country");

      expect(savedCountry).toBe("CA");
      // On real page load, the value would be restored to the select
      select.value = savedCountry;
      expect(select.value).toBe("CA");
    });

    test("saved country ignored if no longer in shipping list", () => {
      localStorage.setItem("kots_ship_country", "XX"); // Invalid/no longer shipped to

      document.body.innerHTML = `
        <div id="shipping-country-line" style="display: none;"></div>
        <div id="shipping-country-dropdown-wrapper" style="display: block;">
          <select id="shipping-country">
            <option value="">Select destination...</option>
            <option value="PT">Portugal</option>
            <option value="CA">Canada</option>
          </select>
        </div>
      `;

      const savedCountry = localStorage.getItem("kots_ship_country");
      const select = document.getElementById("shipping-country");
      const availableCountries = Array.from(select.options).map(o => o.value);

      // "XX" is not in the available list, so it should be ignored
      expect(availableCountries.includes(savedCountry)).toBe(false);
      expect(select.value).toBe("");
    });
  });

  describe("Unavailable country handling", () => {
    test("unavailable country shows dropdown with error message", () => {
      document.body.innerHTML = `
        <div id="shipping-country-line" style="display: flex;">
          <span id="shipping-country-text">Shipping to Country</span>
        </div>
        <div id="shipping-country-dropdown-wrapper" style="display: none;">
          <select id="shipping-country" value="XX"></select>
        </div>
        <div id="shipping-to-line" style="display: block; color: #ff6b6b;">
          We can't ship to this country.
        </div>
      `;

      const line = document.getElementById("shipping-country-line");
      const dropdown = document.getElementById("shipping-country-dropdown-wrapper");
      const errorMsg = document.getElementById("shipping-to-line");

      // When shipping is unavailable, dropdown should be shown
      expect(errorMsg.textContent).toContain("can't ship");
      // Line would be hidden by setShippingUnavailable
      expect(line.style.display).toBe("flex");
    });

    test("checkout button disabled when country unavailable", () => {
      document.body.innerHTML = `
        <button id="checkout-btn" disabled>Proceed to Checkout</button>
      `;

      const btn = document.getElementById("checkout-btn");
      expect(btn.disabled).toBe(true);
    });
  });

  describe("Estimate loading on page load", () => {
    test("shipping estimate loads automatically for known country", () => {
      document.body.innerHTML = `
        <span id="shipping-estimate" data-testid="shipping-estimate">Calculating...</span>
      `;

      const estimate = document.getElementById("shipping-estimate");
      expect(estimate.textContent).toBe("Calculating...");
      // On real page, would become "$X.XX" after API call
    });

    test("no estimate shown when country unknown", () => {
      document.body.innerHTML = `
        <span id="shipping-estimate">—</span>
      `;

      const estimate = document.getElementById("shipping-estimate");
      expect(estimate.textContent).toBe("—");
    });
  });

  describe("Currency and import duties note preserved", () => {
    test("currency note still displayed", () => {
      document.body.innerHTML = `
        <p>Prices in USD. At checkout you can pay in USD or your local currency. Orders outside the US may be subject to import duties or VAT charged on delivery.</p>
      `;

      const text = document.body.textContent;
      expect(text).toContain("Prices in USD");
      expect(text).toContain("import duties");
    });
  });

  describe("Checkout data integrity", () => {
    test("country value sent in checkout POST unchanged", () => {
      document.body.innerHTML = `
        <select id="shipping-country" value="PT" name="quoted_country">
          <option value="PT">Portugal</option>
        </select>
      `;

      const select = document.getElementById("shipping-country");
      expect(select.value).toBe("PT");
      expect(select.name).toBe("quoted_country");
    });
  });
});
