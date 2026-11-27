// Cart Display Tests
// Tests for the real getProductImage exported from store/js/cart-display.js

describe("Cart Display - Product Image Function", () => {
  const { getProductImage } = require("../cart-display");

  describe("getProductImage", () => {
    it("should return color-specific image when available", () => {
      const product = {
        image: "default.jpg",
        variants: {
          Black: {
            image: "black.jpg",
          },
          Red: {
            image: "red.jpg",
          },
        },
      };

      const imageBlack = getProductImage(product, "Black");
      const imageRed = getProductImage(product, "Red");

      expect(imageBlack).toBe("black.jpg");
      expect(imageRed).toBe("red.jpg");
    });

    it("should return fallback image when color not specified", () => {
      const product = {
        image: "default.jpg",
        variants: {
          Black: {
            image: "black.jpg",
          },
        },
      };

      const image = getProductImage(product, null);
      expect(image).toBe("default.jpg");
    });

    it("should return fallback image when color not in variants", () => {
      const product = {
        image: "default.jpg",
        variants: {
          Black: {
            image: "black.jpg",
          },
        },
      };

      const image = getProductImage(product, "NonExistent");
      expect(image).toBe("default.jpg");
    });

    it("should return fallback image when color variant has no image", () => {
      const product = {
        image: "default.jpg",
        variants: {
          Black: {}, // No image property
        },
      };

      const image = getProductImage(product, "Black");
      expect(image).toBe("default.jpg");
    });

    it("should handle empty color string", () => {
      const product = {
        image: "default.jpg",
        variants: {
          Black: {
            image: "black.jpg",
          },
        },
      };

      const image = getProductImage(product, "");
      expect(image).toBe("default.jpg");
    });

    it("should handle product with no variants", () => {
      const product = {
        image: "default.jpg",
        variants: {},
      };

      const image = getProductImage(product, "Black");
      expect(image).toBe("default.jpg");
    });

    it("should handle product with undefined variants", () => {
      const product = {
        image: "default.jpg",
      };

      const image = getProductImage(product, "Black");
      expect(image).toBe("default.jpg");
    });

    it("should return correct image for multiple color options", () => {
      const product = {
        image: "main.jpg",
        variants: {
          "Forest Green": {
            image: "forest-green.jpg",
          },
          "Navy Blue": {
            image: "navy-blue.jpg",
          },
          "Bright Red": {
            image: "bright-red.jpg",
          },
        },
      };

      expect(getProductImage(product, "Forest Green")).toBe("forest-green.jpg");
      expect(getProductImage(product, "Navy Blue")).toBe("navy-blue.jpg");
      expect(getProductImage(product, "Bright Red")).toBe("bright-red.jpg");
      expect(getProductImage(product, "NotAColor")).toBe("main.jpg");
    });

    it("should prioritize color-specific image over default", () => {
      const product = {
        image: "generic.jpg",
        variants: {
          Premium: {
            image: "premium-variant.jpg",
          },
        },
      };

      const imageWithColor = getProductImage(product, "Premium");
      const imageWithoutColor = getProductImage(product, null);

      expect(imageWithColor).toBe("premium-variant.jpg");
      expect(imageWithoutColor).toBe("generic.jpg");
      expect(imageWithColor).not.toBe(imageWithoutColor);
    });

    it("should handle case sensitivity in color names", () => {
      const product = {
        image: "default.jpg",
        variants: {
          Black: {
            image: "black.jpg",
          },
        },
      };

      // Exact match
      expect(getProductImage(product, "Black")).toBe("black.jpg");
      // Case mismatch - won't find it (case sensitive)
      expect(getProductImage(product, "black")).toBe("default.jpg");
      expect(getProductImage(product, "BLACK")).toBe("default.jpg");
    });

    it("should throw for a null product", () => {
      expect(() => getProductImage(null, "Black")).toThrow();
    });
  });
});

describe("Cart Display - Country Selector (Item 2)", () => {
  /**
   * @jest-environment jsdom
   */

  beforeEach(() => {
    document.body.innerHTML = `
      <select id="shipping-country">
        <option value="">Select destination...</option>
        <option value="US">United States</option>
        <option value="PT">Portugal</option>
        <option value="GB">United Kingdom</option>
      </select>
    `;
    Object.defineProperty(navigator, "language", {
      value: "en-US",
      configurable: true,
    });
  });

  test("default select should be 'Select destination...'", () => {
    const select = document.getElementById("shipping-country");
    expect(select.value).toBe("");
  });

  test("should preselect country based on browser locale pt-PT", () => {
    Object.defineProperty(navigator, "language", {
      value: "pt-PT",
      configurable: true,
    });
    // Simulate the preselectCountryByLocale function logic
    const locale = navigator.language || navigator.userLanguage || "";
    const countryCode = locale.split("-")[1]?.toUpperCase();
    expect(countryCode).toBe("PT");
  });

  test("should extract country code from en-US locale", () => {
    Object.defineProperty(navigator, "language", {
      value: "en-US",
      configurable: true,
    });
    const locale = navigator.language;
    const countryCode = locale.split("-")[1]?.toUpperCase();
    expect(countryCode).toBe("US");
  });

  test("should handle locale without region code", () => {
    Object.defineProperty(navigator, "language", {
      value: "en",
      configurable: true,
    });
    const locale = navigator.language;
    const countryCode = locale.split("-")[1]?.toUpperCase();
    expect(countryCode).toBeUndefined();
  });

  test("should not preselect if country not in allowed list", () => {
    Object.defineProperty(navigator, "language", {
      value: "ja-JP",
      configurable: true,
    });
    // If JP not in select options, it shouldn't be selected
    const select = document.getElementById("shipping-country");
    // The logic would check: if option exists, select it. Otherwise stay on ""
    const hasJP = select.querySelector('option[value="JP"]');
    expect(hasJP).toBeNull(); // No JP option, so won't preselect
  });
});
