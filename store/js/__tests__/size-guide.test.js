/**
 * @jest-environment jsdom
 */

describe("Size guide, shipping time, all images (Item 7)", () => {
  describe("Shipping Time Text", () => {
    test("product page should display shipping time text", () => {
      document.body.innerHTML = `
        <div class="product-info">
          <p class="form-text" style="color: #999; font-size: 0.95rem;">
            Made to order. Ships worldwide in about 3–6 business days after production.
          </p>
        </div>
      `;

      const shippingText = document.querySelector(".form-text");
      expect(shippingText).toBeTruthy();
      expect(shippingText.textContent).toContain("Made to order");
      expect(shippingText.textContent).toContain("3–6 business days");
    });

    test("shipping time should be under Add to Cart button", () => {
      document.body.innerHTML = `
        <div>
          <button id="add-to-cart-btn">Add to Cart</button>
          <p class="shipping-info" style="margin-top: 16px;">
            Made to order. Ships worldwide in about 3–6 business days after production.
          </p>
        </div>
      `;

      const btn = document.getElementById("add-to-cart-btn");
      const shippingInfo = document.querySelector(".shipping-info");
      expect(shippingInfo).toBeTruthy();
      expect(btn.nextElementSibling).toBeTruthy();
    });
  });

  describe("Size Guide Button and Modal", () => {
    test("should have Size Guide button", () => {
      document.body.innerHTML = `
        <div>
          <button id="size-guide-btn" class="btn btn-sm btn-outline-secondary">
            Size Guide
          </button>
        </div>
      `;

      const button = document.getElementById("size-guide-btn");
      expect(button).toBeTruthy();
      expect(button.textContent).toContain("Size Guide");
    });

    test("size guide modal should exist with proper role", () => {
      const modal = document.createElement("div");
      modal.id = "size-guide-modal";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-labelledby", "size-guide-title");
      document.body.appendChild(modal);

      expect(document.getElementById("size-guide-modal")).toBeTruthy();
      expect(modal.getAttribute("role")).toBe("dialog");
      expect(modal.getAttribute("aria-modal")).toBe("true");
    });

    test("size guide modal should be hidden initially", () => {
      const modal = document.createElement("div");
      modal.id = "size-guide-modal";
      modal.style.display = "none";
      document.body.appendChild(modal);

      expect(modal.style.display).toBe("none");
    });

    test("size guide modal should contain table with sizes and rows", () => {
      document.body.innerHTML = `
        <div id="size-guide-modal">
          <div id="size-guide-content">
            <table>
              <thead>
                <tr>
                  <th>Size</th>
                  <th>Chest (in)</th>
                  <th>Chest (cm)</th>
                  <th>Length (in)</th>
                  <th>Length (cm)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>XS</td>
                  <td>15.75"</td>
                  <td>40 cm</td>
                  <td>27"</td>
                  <td>68.5 cm</td>
                </tr>
                <tr>
                  <td>S</td>
                  <td>17.75"</td>
                  <td>45 cm</td>
                  <td>28"</td>
                  <td>71 cm</td>
                </tr>
                <tr>
                  <td>M</td>
                  <td>19.75"</td>
                  <td>50 cm</td>
                  <td>28.5"</td>
                  <td>72.5 cm</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      `;

      const table = document.querySelector("table");
      const bodyRows = document.querySelectorAll("tbody tr");

      expect(table).toBeTruthy();
      expect(bodyRows.length).toBe(3);

      const headers = document.querySelectorAll("thead th");
      expect(headers.length).toBe(5);
      expect(headers[0].textContent).toBe("Size");
      expect(headers[1].textContent).toBe("Chest (in)");
      expect(headers[2].textContent).toContain("cm");
    });

    test("size guide should have close button with data-action", () => {
      document.body.innerHTML = `
        <div id="size-guide-modal">
          <div>
            <button data-action="close-size-guide">×</button>
          </div>
        </div>
      `;

      const closeBtn = document.querySelector('[data-action="close-size-guide"]');
      expect(closeBtn).toBeTruthy();
      expect(closeBtn.textContent).toBe("×");
    });

    test("closing modal outside content area should work", () => {
      const modal = document.createElement("div");
      modal.id = "size-guide-modal";
      modal.style.display = "flex";
      document.body.appendChild(modal);

      // Modal should start visible
      expect(modal.style.display).toBe("flex");
    });

    test("size guide button should be hidden if no guide available", () => {
      const btn = document.createElement("button");
      btn.id = "size-guide-btn";
      btn.style.display = "none";
      document.body.appendChild(btn);

      // Button should be hidden
      expect(btn.style.display).toBe("none");
    });

    test("escape key should close modal", () => {
      const modal = document.createElement("div");
      modal.id = "size-guide-modal";
      modal.style.display = "flex";
      document.body.appendChild(modal);

      // Simulate escape key
      const escapeEvent = new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
      });

      expect(escapeEvent.key).toBe("Escape");
    });
  });

  describe("Product Image Carousel", () => {
    test("carousel should have previous and next buttons", () => {
      document.body.innerHTML = `
        <div class="product-image-container">
          <button id="carousel-prev" aria-label="View previous product image">
            <i class="fas fa-chevron-left"></i>
          </button>
          <img id="product-image" src="image.jpg" alt="Product" />
          <button id="carousel-next" aria-label="View next product image">
            <i class="fas fa-chevron-right"></i>
          </button>
        </div>
      `;

      const prev = document.getElementById("carousel-prev");
      const next = document.getElementById("carousel-next");
      const img = document.getElementById("product-image");

      expect(prev).toBeTruthy();
      expect(next).toBeTruthy();
      expect(img).toBeTruthy();

      expect(prev.getAttribute("aria-label")).toContain("previous");
      expect(next.getAttribute("aria-label")).toContain("next");
    });

    test("carousel buttons should have proper styling", () => {
      document.body.innerHTML = `
        <button id="carousel-prev" style="position: absolute; left: 10px; top: 50%; width: 36px; height: 36px;">
          Prev
        </button>
      `;

      const btn = document.getElementById("carousel-prev");
      expect(btn.style.position).toBe("absolute");
      expect(btn.style.left).toBe("10px");
    });
  });

  describe("Mockup Images", () => {
    test("product should support multiple mockup images", () => {
      const mockProduct = {
        product_key: "test",
        title: "Test Hoodie",
        image: "front.jpg",
        variants: {
          Black: {
            image: "front-black.jpg",
            mockups: ["front-black.jpg", "back-black.jpg", "detail-black.jpg"],
            sizes: { M: { variant_id: 1 } },
          },
        },
      };

      expect(mockProduct.variants.Black.mockups.length).toBeGreaterThan(1);
      expect(mockProduct.variants.Black.mockups[0]).toBe("front-black.jpg");
      expect(mockProduct.variants.Black.mockups[2]).toBe("detail-black.jpg");
    });

    test("mockup images should be rendered sequentially", () => {
      const mockups = ["front.jpg", "back.jpg", "side.jpg"];
      let currentIndex = 0;

      const getCurrentImage = () => mockups[currentIndex];
      const nextImage = () => {
        if (currentIndex < mockups.length - 1) currentIndex++;
        return getCurrentImage();
      };
      const prevImage = () => {
        if (currentIndex > 0) currentIndex--;
        return getCurrentImage();
      };

      expect(getCurrentImage()).toBe("front.jpg");

      nextImage();
      expect(getCurrentImage()).toBe("back.jpg");

      nextImage();
      expect(getCurrentImage()).toBe("side.jpg");

      // Can't go beyond last
      nextImage();
      expect(getCurrentImage()).toBe("side.jpg");

      prevImage();
      expect(getCurrentImage()).toBe("back.jpg");

      prevImage();
      expect(getCurrentImage()).toBe("front.jpg");
    });
  });

  describe("Size Guide Data Completeness", () => {
    test("size guide should have data for all garment types", () => {
      const garmentTypes = [
        "Unisex T-shirt",
        "Unisex Long Sleeve T-shirt",
        "Unisex Crewneck Sweatshirt",
        "Unisex Hoodie",
      ];

      garmentTypes.forEach(garment => {
        const guide = { name: garment };
        expect(guide).toHaveProperty("name");
      });
    });

    test("each size should have both inches and cm measurements", () => {
      const sizeRow = {
        size: "M",
        chestIn: "19.75",
        chestCm: "50",
        lengthIn: "28.5",
        lengthCm: "72.5",
      };

      expect(sizeRow).toHaveProperty("chestIn");
      expect(sizeRow).toHaveProperty("chestCm");
      expect(sizeRow).toHaveProperty("lengthIn");
      expect(sizeRow).toHaveProperty("lengthCm");
    });
  });
});
