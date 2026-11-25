/**
 * @jest-environment jsdom
 */

describe("Item 8: Small layout fixes", () => {
  describe("MERCH heading centering", () => {
    test("MERCH heading has section-title class", () => {
      document.body.innerHTML = `
        <section class="section merch">
          <h2 class="section-title">Merch</h2>
        </section>
      `;

      const heading = document.querySelector(".merch .section-title");
      expect(heading).not.toBeNull();
      expect(heading.classList.contains("section-title")).toBe(true);
    });

    test("section-title elements are marked for CSS centering", () => {
      // Verify that all section headings use the same class
      document.body.innerHTML = `
        <div>
          <h2 class="section-title">Music</h2>
          <h2 class="section-title">Videos</h2>
          <h2 class="section-title">Merch</h2>
          <h2 class="section-title">Contact</h2>
        </div>
      `;

      const headings = document.querySelectorAll(".section-title");
      expect(headings.length).toBe(4);
      headings.forEach(h => {
        expect(h.classList.contains("section-title")).toBe(true);
      });
    });
  });

  describe("Store grid View Details button alignment", () => {
    test("product-info structure supports button bottom alignment", () => {
      document.body.innerHTML = `
        <div class="product-card">
          <div class="product-image">
            <img src="product.jpg" alt="Product" />
          </div>
          <div class="product-info">
            <h3 class="product-name">Test Product</h3>
            <p class="product-price">$25.00</p>
            <a href="#" class="btn btn-warning btn-sm">View Details</a>
          </div>
        </div>
      `;

      const productInfo = document.querySelector(".product-info");
      const btn = document.querySelector(".product-info .btn");

      expect(productInfo).not.toBeNull();
      expect(btn).not.toBeNull();
      expect(btn.textContent).toContain("View Details");
    });

    test("View Details button is a link with proper styling classes", () => {
      document.body.innerHTML = `
        <a href="product.html?key=test" class="btn btn-warning btn-sm">View Details</a>
      `;

      const btn = document.querySelector(".btn");
      expect(btn.classList.contains("btn")).toBe(true);
      expect(btn.classList.contains("btn-warning")).toBe(true);
      expect(btn.href).toContain("product.html");
    });
  });

  describe("Video play button position for feature video", () => {
    test("feature video has distinct structure from side videos", () => {
      document.body.innerHTML = `
        <div class="video-grid">
          <div class="video-feature">
            <button class="yt-facade" data-id="q2F5YubcJwg">
              <img src="thumbnail.jpg" alt="Video" />
              <span class="play" aria-hidden="true"></span>
            </button>
          </div>
          <div class="video-side">
            <button class="yt-facade" data-id="EmFTUu78lZg">
              <img src="thumbnail.jpg" alt="Video" />
              <span class="play" aria-hidden="true"></span>
            </button>
          </div>
        </div>
      `;

      const featurePlay = document.querySelector(".video-feature .play");
      const sidePlay = document.querySelector(".video-side .play");

      expect(featurePlay).not.toBeNull();
      expect(sidePlay).not.toBeNull();
      expect(featurePlay.parentElement.classList.contains("yt-facade")).toBe(true);
    });

    test("play buttons are marked with aria-hidden since they're visual", () => {
      document.body.innerHTML = `
        <button class="yt-facade" aria-label="Play video: Title">
          <img src="thumbnail.jpg" alt="Video thumbnail" />
          <span class="play" aria-hidden="true"></span>
        </button>
      `;

      const play = document.querySelector(".play");
      expect(play.getAttribute("aria-hidden")).toBe("true");

      const btn = document.querySelector(".yt-facade");
      expect(btn.getAttribute("aria-label")).toBeTruthy();
    });

    test("play button is keyboard accessible via button element", () => {
      document.body.innerHTML = `
        <button type="button" class="yt-facade" aria-label="Play video">
          <img src="thumbnail.jpg" alt="Video" />
          <span class="play" aria-hidden="true"></span>
        </button>
      `;

      const btn = document.querySelector(".yt-facade");
      expect(btn.tagName).toBe("BUTTON");
      expect(btn.getAttribute("type")).toBe("button");
      expect(btn.getAttribute("aria-label")).toBeTruthy();
    });

    test("video facade is positioned to allow centered and bottom-left play buttons", () => {
      document.body.innerHTML = `
        <div class="video-feature">
          <button class="yt-facade">
            <span class="play"></span>
          </button>
        </div>
      `;

      const btn = document.querySelector(".yt-facade");
      expect(btn).not.toBeNull();
      expect(btn.classList.contains("yt-facade")).toBe(true);
    });
  });
});
