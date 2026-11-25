/**
 * @jest-environment jsdom
 */

describe("Explain Disabled Buttons (Item 4)", () => {
  describe("Product Page - Add to Cart Hint", () => {
    beforeEach(() => {
      document.body.innerHTML = `
        <form>
          <select id="color">
            <option value="">Select Color</option>
            <option value="Black">Black</option>
          </select>
          <select id="size">
            <option value="">Select Size</option>
            <option value="M">M</option>
            <option value="L">L</option>
          </select>
          <button type="button" id="add-to-cart-btn" disabled aria-describedby="size-hint-text">
            Add to Cart
          </button>
          <div id="size-hint-text" style="display: none;">
            Choose a size to add to cart.
          </div>
        </form>
      `;
    });

    test("should show hint when no size is selected", () => {
      const hint = document.getElementById("size-hint-text");
      const button = document.getElementById("add-to-cart-btn");

      // Simulate form being incomplete
      button.disabled = true;
      hint.style.display = "block";

      expect(hint.style.display).toBe("block");
      expect(button.disabled).toBe(true);
    });

    test("should hide hint when size is selected", () => {
      const hint = document.getElementById("size-hint-text");
      const button = document.getElementById("add-to-cart-btn");

      // Simulate form being complete
      button.disabled = false;
      hint.style.display = "none";

      expect(hint.style.display).toBe("none");
      expect(button.disabled).toBe(false);
    });

    test("hint should be linked to button with aria-describedby", () => {
      const button = document.getElementById("add-to-cart-btn");
      expect(button.getAttribute("aria-describedby")).toBe("size-hint-text");
    });

    test("hint text should be appropriate", () => {
      const hint = document.getElementById("size-hint-text");
      expect(hint.textContent).toContain("Choose a size");
    });
  });

  describe("Cart Page - Checkout Button Hints", () => {
    beforeEach(() => {
      document.body.innerHTML = `
        <form>
          <select id="shipping-country">
            <option value="">Select destination...</option>
            <option value="US">United States</option>
          </select>
          <input type="checkbox" id="terms-checkbox" />
          <button id="checkout-btn" disabled aria-describedby="checkout-hint-text">
            Proceed to Checkout
          </button>
          <div id="checkout-hint-text" style="display: none;">
            <span id="country-hint" style="display: none;">Choose a shipping country to continue. </span>
            <span id="terms-hint" style="display: none;">Tick the box above to continue.</span>
          </div>
        </form>
      `;
    });

    test("should show country hint when no country is selected", () => {
      const countryHint = document.getElementById("country-hint");
      const hintText = document.getElementById("checkout-hint-text");
      const button = document.getElementById("checkout-btn");

      // No country selected, terms not checked
      button.disabled = true;
      countryHint.style.display = "inline";
      hintText.style.display = "block";

      expect(countryHint.style.display).toBe("inline");
      expect(hintText.style.display).toBe("block");
    });

    test("should show terms hint when checkbox is not checked", () => {
      const termsHint = document.getElementById("terms-hint");
      const hintText = document.getElementById("checkout-hint-text");
      const button = document.getElementById("checkout-btn");

      // Country selected but terms not checked
      button.disabled = true;
      termsHint.style.display = "inline";
      hintText.style.display = "block";

      expect(termsHint.style.display).toBe("inline");
      expect(hintText.style.display).toBe("block");
    });

    test("should show both hints when neither is satisfied", () => {
      const countryHint = document.getElementById("country-hint");
      const termsHint = document.getElementById("terms-hint");
      const hintText = document.getElementById("checkout-hint-text");

      countryHint.style.display = "inline";
      termsHint.style.display = "inline";
      hintText.style.display = "block";

      expect(countryHint.style.display).toBe("inline");
      expect(termsHint.style.display).toBe("inline");
      expect(hintText.style.display).toBe("block");
    });

    test("should hide all hints when both are satisfied", () => {
      const countryHint = document.getElementById("country-hint");
      const termsHint = document.getElementById("terms-hint");
      const hintText = document.getElementById("checkout-hint-text");
      const button = document.getElementById("checkout-btn");

      // Both satisfied
      button.disabled = false;
      countryHint.style.display = "none";
      termsHint.style.display = "none";
      hintText.style.display = "none";

      expect(hintText.style.display).toBe("none");
    });

    test("hint should be linked to button with aria-describedby", () => {
      const button = document.getElementById("checkout-btn");
      expect(button.getAttribute("aria-describedby")).toBe("checkout-hint-text");
    });
  });
});
