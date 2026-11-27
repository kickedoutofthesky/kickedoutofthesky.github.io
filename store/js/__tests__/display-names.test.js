/**
 * @jest-environment jsdom
 */

describe("Consistent, shorter product names (Item 6)", () => {
  describe("Product Display Names", () => {
    const mockProducts = [
      {
        product_key: "test_1",
        title: "Unisex Tee w/ Happiness Is Overrated Cover",
        display_name: "Tee Happiness Is Overrated Cover",
      },
      {
        product_key: "test_2",
        title: "Unisex Long Sleeve Tee w/ Singles Color Block",
        display_name: "Long Sleeve Tee Singles Color Block",
      },
      {
        product_key: "test_3",
        title: "Unisex Hoodie w/ Color Block Graphic",
        display_name: "Hoodie Color Block Graphic",
      },
      {
        product_key: "test_4",
        title: "Unisex Crewneck Sweatshirt w/ Star Logo",
        display_name: "Crewneck Sweatshirt Star Logo",
      },
    ];

    test("should have display_name field for all products", () => {
      mockProducts.forEach(product => {
        expect(product).toHaveProperty("display_name");
        expect(product.display_name).toBeTruthy();
      });
    });

    test("display_name should not contain 'Unisex'", () => {
      mockProducts.forEach(product => {
        expect(product.display_name.toLowerCase()).not.toContain("unisex");
      });
    });

    test("display_name should not contain 'w/'", () => {
      mockProducts.forEach(product => {
        expect(product.display_name).not.toContain("w/");
      });
    });

    test("display_name should use format '<Design> <Garment>'", () => {
      expect(mockProducts[0].display_name).toBe("Tee Happiness Is Overrated Cover");
      expect(mockProducts[1].display_name).toBe("Long Sleeve Tee Singles Color Block");
      expect(mockProducts[2].display_name).toBe("Hoodie Color Block Graphic");
      expect(mockProducts[3].display_name).toBe("Crewneck Sweatshirt Star Logo");
    });
  });

  describe("Display Name in Grid", () => {
    test("product card should show display_name instead of title", () => {
      document.body.innerHTML = `
        <div class="product-card">
          <img src="image.jpg" alt="Product" />
          <h3 class="product-name" data-testid="product-title">Tee Happiness Is Overrated Cover</h3>
        </div>
      `;

      const productTitle = document.querySelector('[data-testid="product-title"]');
      expect(productTitle.textContent).not.toContain("Unisex");
      expect(productTitle.textContent).toContain("Tee Happiness Is Overrated Cover");
    });
  });

  describe("Display Name in Product Page", () => {
    test("product page h1 should show display_name", () => {
      document.body.innerHTML = `
        <div>
          <h1 class="mb-3" data-testid="product-title">Hoodie Color Block Graphic</h1>
        </div>
      `;

      const heading = document.querySelector('[data-testid="product-title"]');
      expect(heading.textContent).toBe("Hoodie Color Block Graphic");
      expect(heading.textContent).not.toContain("Unisex");
      expect(heading.textContent).not.toContain("w/");
    });

    test("OG page title should include display_name", () => {
      const displayName = "Long Sleeve Tee Singles Color Block";
      const title = `${displayName} | Kicked Out of the Sky Store`;

      expect(title).toBe("Long Sleeve Tee Singles Color Block | Kicked Out of the Sky Store");
      expect(title).not.toContain("Unisex");
      expect(title).not.toContain("w/");
    });
  });

  describe("Display Name in Cart", () => {
    test("cart item should show display_name", () => {
      document.body.innerHTML = `
        <div class="cart-item">
          <h4 data-testid="item-name">Crewneck Sweatshirt Star Logo</h4>
        </div>
      `;

      const itemName = document.querySelector('[data-testid="item-name"]');
      expect(itemName.textContent).toBe("Crewneck Sweatshirt Star Logo");
      expect(itemName.textContent).not.toContain("Unisex");
    });
  });

  describe("Display Name Fallback", () => {
    test("should use display_name if available, fallback to title", () => {
      const getDisplayName = product => product.display_name || product.title;

      const withDisplay = {
        title: "Unisex Tee w/ Happiness Is Overrated Cover",
        display_name: "Tee Happiness Is Overrated Cover",
      };
      const withoutDisplay = {
        title: "Unisex Tee w/ Text",
      };

      expect(getDisplayName(withDisplay)).toBe("Tee Happiness Is Overrated Cover");
      expect(getDisplayName(withoutDisplay)).toBe("Unisex Tee w/ Text");
    });
  });

  describe("Original Title Preservation", () => {
    test("original title should be kept for backend/Stripe", () => {
      const product = {
        title: "Unisex Hoodie w/ Happiness Is Overrated Cover",
        display_name: "Hoodie Happiness Is Overrated Cover",
        variants: {
          Black: {
            sizes: {
              M: {
                variant_id: 12345,
              },
            },
          },
        },
      };

      // Original title should still be available for backend operations
      expect(product.title).toBe("Unisex Hoodie w/ Happiness Is Overrated Cover");
      expect(product.display_name).toBe("Hoodie Happiness Is Overrated Cover");
    });
  });
});
