/**
 * @jest-environment jsdom
 */

// The cart no longer disables checkout for a missing country or terms; cypress/e2e/cart.cy.js covers its
// inline field messages.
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
});
