/* global cart, playDingSound, createCartBurst */
// Product Detail Page
/* eslint-disable no-unused-vars */
import { formatUSD, PRICE_DISCLAIMER_WITH_LINK } from "../../js/money.js";
import {
  getColorNamesFromProduct,
  getSizesForColor,
  getVariantIdForColorSize,
  getPriceForColorSize,
  getImageForColor,
  validateProductFormData,
  constrainZoomLevel,
  calculateZoomIncrement,
  validateCarouselIndex,
  isProductSticker,
  getMockupsForColor,
  getPriceRangeFromProduct,
} from "./utils/fixtures/product-utilities.js";
/* eslint-enable no-unused-vars */
let currentProduct = null;
let productViewTracked = false;
let currentImageIndex = 0; // Track carousel position (0 = main, 1 = sleeve mockup)

// Zoom and Pan state (zoomLevel is a scale multiplier: 1 = 100%)
const ZOOM_MIN = 1;
const ZOOM_MAX = 3;
const ZOOM_STEP = 0.2;
let zoomLevel = 1;
let panX = 0;
let panY = 0;
let isDragging = false;
let dragStartX = 0;
let dragStartY = 0;
let dragStartPanX = 0;
let dragStartPanY = 0;

// Size guide data for different garment types
const GARMENT_SIZE_GUIDES = {
  "Unisex T-shirt": {
    name: "T-Shirt",
    sizes: [
      { size: "XS", chestIn: "15.75", chestCm: "40", lengthIn: "27", lengthCm: "68.5" },
      { size: "S", chestIn: "17.75", chestCm: "45", lengthIn: "28", lengthCm: "71" },
      { size: "M", chestIn: "19.75", chestCm: "50", lengthIn: "28.5", lengthCm: "72.5" },
      { size: "L", chestIn: "21.75", chestCm: "55", lengthIn: "29", lengthCm: "73.5" },
      { size: "XL", chestIn: "23.75", chestCm: "60", lengthIn: "29.5", lengthCm: "75" },
      { size: "2XL", chestIn: "25.75", chestCm: "65", lengthIn: "30", lengthCm: "76" },
    ],
  },
  "Unisex Long Sleeve T-shirt": {
    name: "Long Sleeve T-Shirt",
    sizes: [
      { size: "XS", chestIn: "15.75", chestCm: "40", lengthIn: "27", lengthCm: "68.5" },
      { size: "S", chestIn: "17.75", chestCm: "45", lengthIn: "28", lengthCm: "71" },
      { size: "M", chestIn: "19.75", chestCm: "50", lengthIn: "28.5", lengthCm: "72.5" },
      { size: "L", chestIn: "21.75", chestCm: "55", lengthIn: "29", lengthCm: "73.5" },
      { size: "XL", chestIn: "23.75", chestCm: "60", lengthIn: "29.5", lengthCm: "75" },
      { size: "2XL", chestIn: "25.75", chestCm: "65", lengthIn: "30", lengthCm: "76" },
    ],
  },
  "Unisex Crewneck Sweatshirt": {
    name: "Crewneck Sweatshirt",
    sizes: [
      { size: "S", chestIn: "19.5", chestCm: "49.5", lengthIn: "27", lengthCm: "68.5" },
      { size: "M", chestIn: "21.5", chestCm: "54.5", lengthIn: "28", lengthCm: "71" },
      { size: "L", chestIn: "23.5", chestCm: "59.5", lengthIn: "29", lengthCm: "73.5" },
      { size: "XL", chestIn: "25.5", chestCm: "64.5", lengthIn: "30", lengthCm: "76" },
      { size: "2XL", chestIn: "27.5", chestCm: "69.5", lengthIn: "31", lengthCm: "78.5" },
    ],
  },
  "Unisex Hoodie": {
    name: "Hoodie",
    sizes: [
      { size: "S", chestIn: "19.5", chestCm: "49.5", lengthIn: "27.75", lengthCm: "70.5" },
      { size: "M", chestIn: "21.5", chestCm: "54.5", lengthIn: "28.75", lengthCm: "73" },
      { size: "L", chestIn: "23.5", chestCm: "59.5", lengthIn: "29.75", lengthCm: "75.5" },
      { size: "XL", chestIn: "25.5", chestCm: "64.5", lengthIn: "30.75", lengthCm: "78" },
      { size: "2XL", chestIn: "27.5", chestCm: "69.5", lengthIn: "31.75", lengthCm: "80.5" },
    ],
  },
};

// Get size guide for current product based on garment name
function getSizeGuideForProduct() {
  if (!currentProduct) return null;
  const garmentName = currentProduct.garment?.name;
  return garmentName ? GARMENT_SIZE_GUIDES[garmentName] : null;
}

// Show size guide modal
function showSizeGuide() {
  const modal = document.getElementById("size-guide-modal");
  if (!modal) return;

  const sizeGuide = getSizeGuideForProduct();
  if (!sizeGuide) {
    // Hide the button if no guide exists
    return;
  }

  const content = document.getElementById("size-guide-content");
  if (content) {
    const tableHtml = `
      <p style="margin-bottom: 20px; color: #ccc;">Measurements are approximate. Fit may vary by fabric.</p>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
        <thead>
          <tr style="border-bottom: 2px solid var(--accent);">
            <th style="padding: 12px; text-align: left; color: var(--accent);">Size</th>
            <th style="padding: 12px; text-align: center;">Chest (in)</th>
            <th style="padding: 12px; text-align: center;">Chest (cm)</th>
            <th style="padding: 12px; text-align: center;">Length (in)</th>
            <th style="padding: 12px; text-align: center;">Length (cm)</th>
          </tr>
        </thead>
        <tbody>
          ${sizeGuide.sizes
            .map(
              (row, idx) => `
            <tr style="border-bottom: 1px solid #333; background: ${idx % 2 === 0 ? "#0a0a0a" : "#1a1a1a"};">
              <td style="padding: 12px; font-weight: bold; color: var(--accent);">${row.size}</td>
              <td style="padding: 12px; text-align: center;">${row.chestIn}"</td>
              <td style="padding: 12px; text-align: center;">${row.chestCm} cm</td>
              <td style="padding: 12px; text-align: center;">${row.lengthIn}"</td>
              <td style="padding: 12px; text-align: center;">${row.lengthCm} cm</td>
            </tr>
          `
            )
            .join("")}
        </tbody>
      </table>
    `;
    content.innerHTML = tableHtml;
  }

  modal.style.display = "flex";

  // Focus the close button for accessibility and Escape key support
  const closeBtn = modal.querySelector('button[data-action="close-size-guide"]');
  if (closeBtn) {
    closeBtn.focus();
  }

  // Handle Escape key
  const handleEscape = e => {
    if (e.key === "Escape") {
      closeSizeGuide();
      document.removeEventListener("keydown", handleEscape);
    }
  };
  document.addEventListener("keydown", handleEscape);
  modal.dataset.escapeListener = "true";
}

// Close size guide modal
function closeSizeGuide() {
  const modal = document.getElementById("size-guide-modal");
  if (modal) {
    modal.style.display = "none";
    // Clean up escape listener
    if (modal.dataset.escapeListener) {
      delete modal.dataset.escapeListener;
    }
  }
}

// Get the list of images for the current color (mockups array or fallback to single image)
function getColorImages() {
  if (!currentProduct) return [];
  const colorSelect = document.getElementById("color");
  const selectedColor = colorSelect?.value || Object.keys(currentProduct.variants)[0];
  const colorData = currentProduct.variants[selectedColor];
  if (!colorData) return [currentProduct.image];

  if (colorData.mockups && colorData.mockups.length > 0) {
    return colorData.mockups;
  }
  return [colorData.image || currentProduct.image];
}

// Get the current display image based on index
function getCurrentDisplayImage() {
  const images = getColorImages();
  if (currentImageIndex < images.length) {
    return images[currentImageIndex];
  }
  return images[0];
}

// Update the carousel UI (show/hide arrows)
function updateCarouselUI() {
  const prevBtn = document.getElementById("carousel-prev");
  const nextBtn = document.getElementById("carousel-next");
  const images = getColorImages();
  const maxIndex = images.length - 1;

  if (maxIndex < 1) {
    if (prevBtn) prevBtn.style.display = "none";
    if (nextBtn) nextBtn.style.display = "none";
    return;
  }

  if (prevBtn) prevBtn.style.display = currentImageIndex > 0 ? "flex" : "none";
  if (nextBtn) nextBtn.style.display = currentImageIndex < maxIndex ? "flex" : "none";
}

// Navigate to previous image

function showPreviousImage() {
  if (currentImageIndex > 0) {
    currentImageIndex--;
    resetZoom();
    updateProductImage();
    updateCarouselUI();
  }
}

// Navigate to next image

function showNextImage() {
  const images = getColorImages();
  if (currentImageIndex < images.length - 1) {
    currentImageIndex++;
    resetZoom();
    updateProductImage();
    updateCarouselUI();
  }
}

// Update the product image display
function updateProductImage() {
  const img = document.getElementById("product-image");
  if (img) {
    const imagePath = getCurrentDisplayImage();
    // Convert relative paths to absolute store paths and encode
    const absolutePath = imagePath.startsWith("/") || imagePath.startsWith("http") ? imagePath : `/store/${imagePath}`;
    img.src = encodeURI(absolutePath);
  }
}

// Zoom and Pan Functions

// Apply zoom and pan transform to image
function applyImageTransform() {
  const img = document.getElementById("product-image");
  if (img) {
    if (isSticker()) return;
    img.style.transform = `scale(${zoomLevel}) translate(${panX}px, ${panY}px)`;

    const zoomDisplay = document.getElementById("zoom-level");
    if (zoomDisplay) {
      zoomDisplay.style.display = zoomLevel > 1 ? "block" : "none";
    }

    const panControls = document.getElementById("pan-controls");
    if (panControls) {
      panControls.style.display = zoomLevel > 1 ? "block" : "none";
    }
  }
}

// Rounded to avoid float drift (e.g. 1.2 - 0.2 = 1.0000000000000002 would keep pan controls visible)
function clampZoom(value) {
  return Math.round(constrainZoomLevel(value, ZOOM_MIN, ZOOM_MAX) * 100) / 100;
}

function zoomIn() {
  zoomLevel = clampZoom(zoomLevel + calculateZoomIncrement("in", ZOOM_STEP));
  updateZoomDisplay();
  applyImageTransform();
}

function zoomOut() {
  zoomLevel = clampZoom(zoomLevel + calculateZoomIncrement("out", ZOOM_STEP));
  if (zoomLevel === ZOOM_MIN) {
    panX = 0;
    panY = 0;
  }
  updateZoomDisplay();
  applyImageTransform();
}

function resetZoom() {
  if (isSticker()) return;
  zoomLevel = 1;
  panX = 0;
  panY = 0;
  updateZoomDisplay();
  applyImageTransform();
}

function panImage(deltaX, deltaY) {
  if (zoomLevel <= 1) return;

  const container = document.getElementById("product-image-container");
  if (!container) return;

  const containerWidth = container.clientWidth;
  const containerHeight = container.clientHeight;
  const maxPanX = (containerWidth * (zoomLevel - 1)) / (2 * zoomLevel);
  const maxPanY = (containerHeight * (zoomLevel - 1)) / (2 * zoomLevel);

  panX = Math.max(-maxPanX, Math.min(maxPanX, panX + deltaX));
  panY = Math.max(-maxPanY, Math.min(maxPanY, panY + deltaY));

  applyImageTransform();
}

function updateZoomDisplay() {
  const zoomDisplay = document.getElementById("zoom-level");
  if (zoomDisplay) {
    zoomDisplay.textContent = Math.round(zoomLevel * 100) + "%";
  }
}

function handleImageWheel(e) {
  if (zoomLevel <= ZOOM_MIN && e.deltaY > 0) {
    return;
  }

  e.preventDefault();

  const oldZoom = zoomLevel;
  const delta = e.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP;
  zoomLevel = clampZoom(zoomLevel + delta);

  if (zoomLevel === ZOOM_MIN) {
    panX = 0;
    panY = 0;
  }

  if (zoomLevel !== oldZoom) {
    updateZoomDisplay();
    applyImageTransform();
  }
}

function handleImageMouseDown(e) {
  if (zoomLevel > 1) {
    isDragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragStartPanX = panX;
    dragStartPanY = panY;
    document.getElementById("product-image-container").style.cursor = "grabbing";
  }
}

function handleImageMouseMove(e) {
  if (isDragging && zoomLevel > 1) {
    const deltaX = e.clientX - dragStartX;
    const deltaY = e.clientY - dragStartY;

    const container = document.getElementById("product-image-container");
    const containerWidth = container.clientWidth;
    const containerHeight = container.clientHeight;
    const maxPanX = (containerWidth * (zoomLevel - 1)) / (2 * zoomLevel);
    const maxPanY = (containerHeight * (zoomLevel - 1)) / (2 * zoomLevel);

    panX = Math.max(-maxPanX, Math.min(maxPanX, dragStartPanX + deltaX / zoomLevel));
    panY = Math.max(-maxPanY, Math.min(maxPanY, dragStartPanY + deltaY / zoomLevel));

    applyImageTransform();
  }
}

function handleImageMouseUp() {
  isDragging = false;
  const container = document.getElementById("product-image-container");
  if (container) container.style.cursor = "default";
}

let touchDistance = 0;

function handleImageTouchStart(e) {
  if (e.touches.length === 2) {
    const touch1 = e.touches[0];
    const touch2 = e.touches[1];
    touchDistance = Math.hypot(touch2.clientX - touch1.clientX, touch2.clientY - touch1.clientY);
  } else if (e.touches.length === 1 && zoomLevel > 1) {
    isDragging = true;
    dragStartX = e.touches[0].clientX;
    dragStartY = e.touches[0].clientY;
    dragStartPanX = panX;
    dragStartPanY = panY;
  }
}

function handleImageTouchMove(e) {
  if (e.touches.length === 2) {
    e.preventDefault();
    const touch1 = e.touches[0];
    const touch2 = e.touches[1];
    const newDistance = Math.hypot(touch2.clientX - touch1.clientX, touch2.clientY - touch1.clientY);

    if (touchDistance > 0) {
      const scale = newDistance / touchDistance;
      const oldZoom = zoomLevel;
      zoomLevel = clampZoom(zoomLevel * scale);

      if (zoomLevel !== oldZoom) {
        updateZoomDisplay();
        applyImageTransform();
      }

      touchDistance = newDistance;
    }
  } else if (isDragging && zoomLevel > 1 && e.touches.length === 1) {
    const deltaX = e.touches[0].clientX - dragStartX;
    const deltaY = e.touches[0].clientY - dragStartY;

    const container = document.getElementById("product-image-container");
    const containerWidth = container.clientWidth;
    const containerHeight = container.clientHeight;
    const maxPanX = (containerWidth * (zoomLevel - 1)) / (2 * zoomLevel);
    const maxPanY = (containerHeight * (zoomLevel - 1)) / (2 * zoomLevel);

    panX = Math.max(-maxPanX, Math.min(maxPanX, dragStartPanX + deltaX / zoomLevel));
    panY = Math.max(-maxPanY, Math.min(maxPanY, dragStartPanY + deltaY / zoomLevel));

    applyImageTransform();
  }
}

function handleImageTouchEnd() {
  isDragging = false;
  touchDistance = 0;
}

function isSticker() {
  return isProductSticker(currentProduct);
}

function initializeZoomPan() {
  const img = document.getElementById("product-image");
  const container = document.getElementById("product-image-container");

  if (container && img) {
    // For stickers: apply 175% zoom and hide all zoom/pan controls
    if (isSticker()) {
      img.style.transform = "scale(1.75)";
      const zoomControls = document.getElementById("zoom-controls");
      const panControls = document.getElementById("pan-controls");
      const zoomDisplay = document.getElementById("zoom-level");
      if (zoomControls) zoomControls.style.display = "none";
      if (panControls) panControls.style.display = "none";
      if (zoomDisplay) zoomDisplay.style.display = "none";
      return;
    }

    img.addEventListener("wheel", handleImageWheel, { passive: false });
    img.addEventListener("mousedown", handleImageMouseDown);
    document.addEventListener("mousemove", handleImageMouseMove);
    document.addEventListener("mouseup", handleImageMouseUp);

    img.addEventListener("touchstart", handleImageTouchStart, { passive: true });
    img.addEventListener("touchmove", handleImageTouchMove, { passive: false });
    img.addEventListener("touchend", handleImageTouchEnd);

    img.addEventListener("mouseenter", function () {
      if (zoomLevel > 1) {
        this.style.cursor = "grab";
      }
    });

    img.addEventListener("mouseleave", function () {
      if (!isDragging) {
        this.style.cursor = "default";
      }
    });

    // Attach zoom control button listeners
    const zoomInBtn = document.querySelector("#zoom-controls button:nth-child(1)");
    const zoomOutBtn = document.querySelector("#zoom-controls button:nth-child(2)");
    const resetZoomBtn = document.querySelector("#zoom-controls button:nth-child(3)");

    if (zoomInBtn) zoomInBtn.addEventListener("click", zoomIn);
    if (zoomOutBtn) zoomOutBtn.addEventListener("click", zoomOut);
    if (resetZoomBtn) resetZoomBtn.addEventListener("click", resetZoom);

    // Attach pan button listeners
    const panButtons = document.querySelectorAll("#pan-controls button");
    if (panButtons.length >= 4) {
      panButtons[0].addEventListener("click", () => panImage(0, 20)); // up
      panButtons[1].addEventListener("click", () => panImage(20, 0)); // left
      panButtons[2].addEventListener("click", () => panImage(-20, 0)); // right
      panButtons[3].addEventListener("click", () => panImage(0, -20)); // down
    }

    // Attach carousel button listeners
    const carouselPrev = document.getElementById("carousel-prev");
    const carouselNext = document.getElementById("carousel-next");
    if (carouselPrev) carouselPrev.addEventListener("click", showPreviousImage);
    if (carouselNext) carouselNext.addEventListener("click", showNextImage);
  }
}

function generateGarmentSection(product) {
  if (!product.garment) {
    return "";
  }

  const garment = product.garment;
  const features = garment.features || [];
  const featuresHTML =
    features.length > 0
      ? `<ul style="margin: 8px 0 0 20px; padding: 0; list-style: disc; color: #ccc;">${features
          .map(f => `<li style="margin-bottom: 4px;">${f}</li>`)
          .join("")}</ul>`
      : "";

  return `
    <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #333;">
      <h4 style="color: #fff; margin-bottom: 15px;">Garment Details</h4>
      <div style="color: #ccc; font-size: 0.95rem; line-height: 1.6;">
        ${garment.name ? `<p style="margin-bottom: 10px;"><strong>${garment.name}</strong></p>` : ""}
        ${garment.material ? `<p style="margin-bottom: 8px;"><strong>Material:</strong> ${garment.material}</p>` : ""}
        ${garment.weight ? `<p style="margin-bottom: 8px;"><strong>Weight:</strong> ${garment.weight}</p>` : ""}
        ${garment.fit ? `<p style="margin-bottom: 8px;"><strong>Fit:</strong> ${garment.fit}</p>` : ""}
        ${features.length > 0 ? `<p style="margin-bottom: 8px;"><strong>Features:</strong>${featuresHTML}</p>` : ""}
        ${garment.care ? `<p style="margin-top: 12px;"><strong>Care:</strong> ${garment.care}</p>` : ""}
      </div>
    </div>
  `;
}

function escapeHtml(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// Shown when the key isn't in the catalog (e.g. a retired design): the first few current products, same cards as the store grid
function renderRetiredProduct(products, limit = 6) {
  const section = document.getElementById("retired");
  const grid = document.getElementById("retired-grid");
  if (!section || !grid) return;

  grid.innerHTML = products
    .slice(0, limit)
    .map(product => {
      const name = escapeHtml(product.display_name || product.title);
      const isSticker = product.title.toLowerCase().includes("sticker");
      return `
        <div class="product-card" data-testid="product-card" style="cursor: pointer">
          <div class="product-image" data-testid="product-image">
            <img loading="lazy" src="${escapeHtml(product.image)}" alt="${name}" style="${isSticker ? "transform: scale(1.75);" : ""}">
          </div>
          <div class="product-info">
            <h3 class="product-name" data-testid="product-title">${name}</h3>
            <p class="product-price" data-testid="product-price">${getPriceDisplay(product)}</p>
            <a href="product.html?key=${encodeURIComponent(product.product_key)}" class="btn btn-warning btn-sm">
              View Details
            </a>
          </div>
        </div>`;
    })
    .join("");
  grid.onclick = event => {
    const link = event.target.closest(".product-card")?.querySelector("a");
    if (link && !event.target.closest("a")) window.location.href = link.href;
  };
  section.hidden = false;
}

document.addEventListener("DOMContentLoaded", async () => {
  const detail = document.getElementById("product-detail");
  const loading = document.getElementById("loading");
  const errorEl = document.getElementById("error");

  // Get product key from URL query parameter
  const params = new URLSearchParams(window.location.search);
  const productKey = params.get("key");

  if (!productKey) {
    console.error("No product key provided in URL");
    loading.style.display = "none";
    detail.style.display = "none";
    errorEl.style.display = "block";
    errorEl.querySelector("p").textContent = "Product not found. Please return to the store.";
    return;
  }

  try {
    // Fetch products data
    const response = await fetch("./data/products.json");

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    // products.json is { _generated, products: [...] } (older copies were a bare array)
    const products = Array.isArray(data) ? data : data.products;
    const product = products.find(p => p.product_key === productKey);

    if (!product) {
      console.error(`Product not found with key: ${productKey}`);
      console.error(
        "Available products:",
        products.map(p => p.product_key)
      );
      loading.style.display = "none";
      detail.style.display = "none";
      renderRetiredProduct(products);
      document.title = "Design retired | Kicked Out Of The Sky Store";
      return;
    }

    currentProduct = product;

    // Clear loading state
    loading.style.display = "none";

    // Add ProductSchema markup
    try {
      const priceRange = getPriceRange(product);
      const schemaName = product.display_name || product.title;
      const schemaScript = document.createElement("script");
      schemaScript.type = "application/ld+json";
      schemaScript.textContent = JSON.stringify({
        "@context": "https://schema.org/",
        "@type": "Product",
        name: schemaName,
        description: `${schemaName} - Official Kicked Out Of The Sky merchandise. Available in multiple sizes.`,
        image: `https://www.kickedoutofthesky.com/store/${encodeURI(product.image)}`,
        brand: {
          "@type": "Brand",
          name: "Kicked Out Of The Sky",
        },
        offers: {
          "@type": "AggregateOffer",
          priceCurrency: "USD",
          lowPrice: priceRange.min.toFixed(2),
          highPrice: priceRange.max.toFixed(2),
          offerCount: Object.keys(product.variants).length,
          availability: "https://schema.org/InStock",
        },
      });
      document.head.appendChild(schemaScript);
    } catch (e) {
      console.error("Failed to add product schema markup:", e);
    }

    // Update meta tags dynamically for SEO
    try {
      const baseUrl = `${window.location.protocol}//${window.location.host}/store/`;
      const productUrl = `${baseUrl}p/${product.product_key}/`;
      const canonicalUrl = `https://www.kickedoutofthesky.com/store/product.html?key=${encodeURIComponent(product.product_key)}`;
      const productImageUrl = `${baseUrl}${encodeURI(product.image)}`;
      const productDescription = `${product.title} - Official Kicked Out Of The Sky merchandise. Available in multiple sizes.`;

      document.title = `${product.display_name || product.title} | Kicked Out Of The Sky Store`;

      const metaUpdates = {
        'meta[name="description"]': { attr: "content", value: productDescription },
        'meta[property="og:title"]': {
          attr: "content",
          value: `${product.display_name || product.title} | Kicked Out Of The Sky Store`,
        },
        'meta[property="og:description"]': { attr: "content", value: productDescription },
        'meta[property="og:url"]': { attr: "content", value: productUrl },
        'meta[property="og:image"]': { attr: "content", value: productImageUrl },
        'meta[name="twitter:title"]': {
          attr: "content",
          value: `${product.display_name || product.title} | Kicked Out Of The Sky Store`,
        },
        'meta[name="twitter:description"]': { attr: "content", value: productDescription },
        'link[rel="canonical"]': { attr: "href", value: canonicalUrl },
      };

      for (const [selector, update] of Object.entries(metaUpdates)) {
        const el = document.querySelector(selector);
        if (el) el.setAttribute(update.attr, update.value);
      }
      // Update address bar to shareable URL
      // URL is already in correct format (product.html?key=...)
    } catch (e) {
      console.error("Failed to update meta tags:", e);
    }

    // Get first color as default
    const availableColors = Object.keys(product.variants);
    const defaultImage =
      product.image.startsWith("/") || product.image.startsWith("http") ? product.image : `/store/${product.image}`;

    // Get price range for display
    const priceDisplay = getPriceDisplay(product);

    // Render product detail
    detail.innerHTML = `
      <div class="row">
        <div class="col-md-7">
            <div class="product-detail-image" style="position: relative;">
              <div id="product-image-container" style="position: relative; overflow: hidden; border-radius: 0.375rem; width: 100%; height: 100%;">
                <img loading="lazy" id="product-image" data-testid="product-image" src="${encodeURI(defaultImage)}" alt="${product.display_name || product.title}" class="rounded" style="width: 100%; height: 100%; object-fit: cover; transition: transform 0.1s ease; transform-origin: center center; user-select: none; -webkit-user-drag: none;">
              </div>

              <!-- Zoom Level Display (above zoom controls) -->
              <div id="zoom-level" style="display: none; position: absolute; bottom: 130px; right: 10px; background: rgba(0,0,0,0.6); color: #fff; padding: 4px 10px; border-radius: 6px; font-size: 13px; z-index: 10;">100%</div>

              <!-- Zoom Controls -->
              <div id="zoom-controls" style="position: absolute; bottom: 10px; right: 10px; display: flex; flex-direction: column; gap: 4px; z-index: 10; pointer-events: auto;">
                <button type="button" aria-label="Zoom in to see product details" title="Zoom In" style="width: 36px; height: 36px; border: none; border-radius: 6px; background: rgba(0,0,0,0.6); color: #fff; font-size: 18px; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: background 0.2s; pointer-events: auto; padding: 0;"><i class="fas fa-search-plus"></i></button>
                <button type="button" aria-label="Zoom out to see full product" title="Zoom Out" style="width: 36px; height: 36px; border: none; border-radius: 6px; background: rgba(0,0,0,0.6); color: #fff; font-size: 18px; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: background 0.2s; pointer-events: auto; padding: 0;"><i class="fas fa-search-minus"></i></button>
                <button type="button" aria-label="Reset product image zoom to original size" title="Reset Zoom" style="width: 36px; height: 36px; border: none; border-radius: 6px; background: rgba(0,0,0,0.6); color: #fff; font-size: 14px; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: background 0.2s; pointer-events: auto; padding: 0;"><i class="fas fa-compress-arrows-alt"></i></button>
              </div>

              <!-- Pan Controls (visible only when zoomed) -->
              <div id="pan-controls" style="display: none; position: absolute; bottom: 10px; left: 10px; z-index: 10; pointer-events: auto;">
                <div style="display: grid; grid-template-columns: 30px 30px 30px; grid-template-rows: 30px 30px 30px; gap: 2px;">
                  <div></div>
                  <button type="button" aria-label="Pan product image up" title="Pan Up" style="width: 30px; height: 30px; border: none; border-radius: 4px; background: rgba(0,0,0,0.6); color: #fff; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 12px; pointer-events: auto; padding: 0;"><i class="fas fa-chevron-up"></i></button>
                  <div></div>
                  <button type="button" aria-label="Pan product image left" title="Pan Left" style="width: 30px; height: 30px; border: none; border-radius: 4px; background: rgba(0,0,0,0.6); color: #fff; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 12px; pointer-events: auto; padding: 0;"><i class="fas fa-chevron-left"></i></button>
                  <div></div>
                  <button type="button" aria-label="Pan product image right" title="Pan Right" style="width: 30px; height: 30px; border: none; border-radius: 4px; background: rgba(0,0,0,0.6); color: #fff; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 12px; pointer-events: auto; padding: 0;"><i class="fas fa-chevron-right"></i></button>
                  <div></div>
                  <button type="button" aria-label="Pan product image down" title="Pan Down" style="width: 30px; height: 30px; border: none; border-radius: 4px; background: rgba(0,0,0,0.6); color: #fff; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 12px; pointer-events: auto; padding: 0;"><i class="fas fa-chevron-down"></i></button>
                  <div></div>
                </div>
              </div>

              <!-- Carousel Arrows for multiple mockup images -->
              <button id="carousel-prev" type="button" aria-label="View previous product image" style="position: absolute; left: 10px; top: 50%; transform: translateY(-50%); width: 36px; height: 36px; border: none; border-radius: 6px; background: rgba(0,0,0,0.6); color: #fff; font-size: 18px; cursor: pointer; display: flex; align-items: center; justify-content: center; z-index: 10; transition: background 0.2s; pointer-events: auto; padding: 0;"><i class="fas fa-chevron-left"></i></button>
              <button id="carousel-next" type="button" aria-label="View next product image" style="position: absolute; right: 10px; top: 50%; transform: translateY(-50%); width: 36px; height: 36px; border: none; border-radius: 6px; background: rgba(0,0,0,0.6); color: #fff; font-size: 18px; cursor: pointer; display: flex; align-items: center; justify-content: center; z-index: 10; transition: background 0.2s; pointer-events: auto; padding: 0;"><i class="fas fa-chevron-right"></i></button>
            </div>
          </div>
          <div class="col-md-5">
            <div class="product-detail-info" style="text-align: left;">
              <h1 class="mb-3" data-testid="product-title">${product.display_name || product.title}</h1>
              <p class="product-detail-price fs-4 mb-4 text-accent" id="price-display" data-testid="product-price">${priceDisplay}</p>

              <form style="margin-bottom: 30px;">
                <div class="mb-4">
                    ${
                      availableColors.length >= 1
                        ? `
                <div class="mb-3">
                  <label for="color" class="form-label">Color</label>
                  <select id="color" data-testid="color-select" class="form-select store-field" onchange="updateColorAndPrice(); checkFormComplete()">
                    ${availableColors.map(color => `<option value="${color}">${product.variants[color].label || color}</option>`).join("")}
                  </select>
                </div>
                `
                        : ""
                    }

                <div class="mb-3">
                  <label for="size" class="form-label">Size</label>
                  <select id="size" data-testid="size-select" class="form-select store-field" onchange="updatePrice(); checkFormComplete()">
                    <option value="">-- Choose a size --</option>
                  </select>
                </div>

                <div class="mb-3">
                  <label for="quantity" class="form-label">Quantity</label>
                  <input type="number" id="quantity" class="form-control store-field" style="max-width: 100px;" min="1" value="1" onchange="checkFormComplete()">
                </div>
              </div>

              <button type="button" id="add-to-cart-btn" class="btn btn-warning btn-lg fw-bold" onclick="addToCart()" aria-describedby="size-hint-text" disabled>
                Add to Cart
              </button>
              <div id="size-hint-text" class="form-text" style="display: none; margin-top: 12px; color: #999;">
                Choose a size to add to cart.
              </div>
              <p class="form-text" style="margin-top: 16px; color: #999; font-size: 0.95rem;">
                Made to order. Ships worldwide in about 3–6 business days after production.
              </p>
              </form>

              <!-- Size Guide -->
              <div style="margin-bottom: 24px;">
                <button type="button" id="size-guide-btn" class="btn btn-sm btn-outline-secondary" style="text-decoration: none; padding: 6px 12px; font-size: 0.95rem;">
                  Size Guide
                </button>
              </div>

              <!-- Garment Specifications -->
              ${generateGarmentSection(product)}
            </div>
          </div>
        </div>
    `;

    // Add size guide modal to the page
    const sizeGuideModal = document.createElement("div");
    sizeGuideModal.id = "size-guide-modal";
    sizeGuideModal.setAttribute("role", "dialog");
    sizeGuideModal.setAttribute("aria-modal", "true");
    sizeGuideModal.setAttribute("aria-labelledby", "size-guide-title");
    sizeGuideModal.style.cssText = `
      display: none;
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.8);
      z-index: 2000;
      align-items: center;
      justify-content: center;
    `;
    sizeGuideModal.innerHTML = `
      <div style="background: #1a1a1a; color: #fff; border-radius: 8px; padding: 32px; max-width: 600px; max-height: 80vh; overflow-y: auto; position: relative;">
        <button data-action="close-size-guide" style="position: absolute; top: 16px; right: 16px; background: none; border: none; color: #fff; font-size: 24px; cursor: pointer; padding: 0; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center;">×</button>
        <h2 style="margin-bottom: 24px; color: #fff;" id="size-guide-title">Size Guide</h2>
        <div id="size-guide-content"></div>
      </div>
    `;
    document.body.appendChild(sizeGuideModal);

    // Close modal when clicking outside
    sizeGuideModal.addEventListener("click", e => {
      if (e.target === sizeGuideModal) {
        closeSizeGuide();
      }
    });

    // Set up Size Guide button and modal close button event listeners
    const sizeGuideBtn = document.getElementById("size-guide-btn");
    const closeModalBtn = sizeGuideModal.querySelector('button[data-action="close-size-guide"]');

    if (sizeGuideBtn) {
      // Hide size guide button if no size guide available
      const sizeGuide = getSizeGuideForProduct();
      if (!sizeGuide) {
        sizeGuideBtn.style.display = "none";
      } else {
        sizeGuideBtn.addEventListener("click", showSizeGuide);
      }
    }

    if (closeModalBtn) {
      closeModalBtn.addEventListener("click", closeSizeGuide);
    }

    // Check for pre-selected variant from URL (e.g. from cart click)
    const urlColor = params.get("color");
    const urlSize = params.get("size");
    const urlQuantity = params.get("quantity");

    // Set color if specified in URL and valid
    const colorSelect = document.getElementById("color");
    if (urlColor && availableColors.includes(urlColor) && colorSelect) {
      colorSelect.value = urlColor;
    }

    const selectedColor = colorSelect ? colorSelect.value : Object.keys(currentProduct.variants)[0];

    // Initialize sizes for selected color and update image
    updateSizes(selectedColor);
    updateColorImage(selectedColor);

    // Set size if specified in URL and valid
    const sizeSelect = document.getElementById("size");
    if (urlSize && sizeSelect) {
      const sizeOption = Array.from(sizeSelect.options).find(o => o.value === urlSize);
      if (sizeOption) {
        sizeSelect.value = urlSize;
      }
    }

    // Set quantity if specified in URL
    if (urlQuantity) {
      const qty = parseInt(urlQuantity, 10);
      if (qty > 0) {
        const quantityInput = document.getElementById("quantity");
        if (quantityInput) {
          quantityInput.value = qty;
        }
      }
    }

    checkFormComplete();
    trackProductView();
  } catch (error) {
    console.error("Error loading product:", error);
    loading.style.display = "none";
    detail.style.display = "none";
    errorEl.style.display = "block";
  }
});

function updateSizes(selectedColor) {
  if (!currentProduct) return;

  const sizeSelect = document.getElementById("size");
  if (!sizeSelect) return;

  const color = selectedColor || document.getElementById("color")?.value;

  // Clear existing sizes
  sizeSelect.innerHTML = '<option value="">-- Choose a size --</option>';

  if (color) {
    // Use utility function to get sizes for color
    const sizes = getSizesForColor(currentProduct, color);

    sizes.forEach(size => {
      const option = document.createElement("option");
      option.value = size;
      option.textContent = size;
      sizeSelect.appendChild(option);
    });

    // Auto-select first size if only one available
    if (sizes.length === 1) {
      sizeSelect.value = sizes[0];
    }
  }

  checkFormComplete();

  // Initialize zoom/pan and carousel
  initializeZoomPan();
  updateCarouselUI();
}

// Update the displayed image based on color selection
function updateColorImage(selectedColor) {
  if (!currentProduct) return;
  const color = selectedColor || document.getElementById("color")?.value;
  if (!color || !currentProduct.variants[color]) return;

  currentImageIndex = 0;
  resetZoom();
  updateProductImage();
  updateCarouselUI();
}

function updateColorAndPrice() {
  const colorSelect = document.getElementById("color");
  const selectedColor = colorSelect.value;

  if (currentProduct && selectedColor && currentProduct.variants[selectedColor]) {
    // Reset sizes for the selected color (different colors may have different sizes)
    updateSizes(selectedColor);
    updateColorImage(selectedColor);
    updatePrice();
  }
}

// eslint-disable-next-line no-unused-vars
function selectColorThumbnail(color) {
  // Update the color dropdown
  const colorSelect = document.getElementById("color");
  if (colorSelect) {
    colorSelect.value = color;
  }

  // Update thumbnail highlights
  const thumbnails = document.querySelectorAll("#color-thumbnails img");
  thumbnails.forEach((thumb, index) => {
    const availableColors = Object.keys(currentProduct.variants);
    if (availableColors[index] === color) {
      thumb.style.border = "3px solid var(--accent)";
    } else {
      thumb.style.border = "2px solid #333";
    }
  });

  // Reset sizes for selected color and update image
  updateSizes(color);
  updateColorImage(color);
  updatePrice();
}

function updatePrice() {
  if (!currentProduct) return;

  const colorSelect = document.getElementById("color");
  const sizeSelect = document.getElementById("size");
  const color = colorSelect?.value || Object.keys(currentProduct.variants)[0];
  const size = sizeSelect.value;

  // If size is selected, show specific variant price
  if (size && color) {
    const variantData = currentProduct.variants[color]?.sizes?.[size];
    if (variantData?.price_cents !== null && variantData?.price_cents !== undefined) {
      document.getElementById("price-display").textContent = formatUSD(variantData.price_cents);
      return;
    }
  }

  // If no size selected or price not found, show price range
  const priceDisplay = getPriceDisplay(currentProduct);
  document.getElementById("price-display").textContent = priceDisplay;
}

function checkFormComplete() {
  const colorSelect = document.getElementById("color");
  const sizeSelect = document.getElementById("size");
  const button = document.getElementById("add-to-cart-btn");
  const sizeHint = document.getElementById("size-hint-text");

  if (!sizeSelect || !button) return;

  // Check if color is required (multiple colors) and selected
  const colorValid = !colorSelect || colorSelect.value !== "";

  // Check if size is selected
  const sizeValid = sizeSelect.value !== "";

  // Enable button only if both are valid
  if (colorValid && sizeValid) {
    button.disabled = false;
    if (sizeHint) sizeHint.style.display = "none";
  } else {
    button.disabled = true;
    if (sizeHint && !sizeValid) sizeHint.style.display = "block";
  }
}

function getTrackingTools() {
  return typeof window !== "undefined" ? window.kotsStoreTracking : null;
}

// ViewContent once per page load. Uses the chosen variant if the URL preselected one,
// otherwise the product key and the lowest price.
function trackProductView() {
  const tools = getTrackingTools();
  if (!tools || !currentProduct || productViewTracked) return;
  productViewTracked = true;

  const color = document.getElementById("color")?.value || Object.keys(currentProduct.variants)[0];
  const size = document.getElementById("size")?.value;
  const variantId = size ? getVariantIdForColorSize(currentProduct, color, size) : null;
  const variantPrice = size ? getPriceForColorSize(currentProduct, color, size) : null;

  tools.trackViewContent({
    id: variantId || currentProduct.product_key,
    name: currentProduct.display_name || currentProduct.title,
    priceCents: variantPrice ?? Math.round(getPriceRange(currentProduct).min * 100),
    quantity: 1,
  });
}

async function addToCart() {
  if (!currentProduct) return;

  const colorSelect = document.getElementById("color");
  const sizeSelect = document.getElementById("size");
  const quantityInput = document.getElementById("quantity");

  if (!sizeSelect || !quantityInput) return;

  const color = colorSelect?.value || Object.keys(currentProduct.variants)[0];
  const size = sizeSelect.value;
  const quantity = parseInt(quantityInput.value) || 1;

  if (!size) {
    alert("Please select a size.");
    return;
  }

  // Add to cart without updating badge yet (skipBadgeUpdate = true)
  cart.addItem(currentProduct.product_key, color, size, quantity, true);

  const tools = getTrackingTools();
  if (tools) {
    tools.trackAddToCart({
      id: getVariantIdForColorSize(currentProduct, color, size) || currentProduct.product_key,
      name: currentProduct.display_name || currentProduct.title,
      priceCents: getPriceForColorSize(currentProduct, color, size) || 0,
      quantity,
    });
  }

  // Show notifications and wait for animation to complete
  playDingSound();
  await createCartBurst();

  // Update badge after animation completes
  cart.updateCartBadge();

  // Navigate to shopping cart page
  window.location.href = "/store/cart.html";
}

// Get all variant prices for a product and return display price (single or range)
function getPriceDisplay(product) {
  if (!product) {
    return formatUSD(0);
  }

  // Use utility function to get price range
  const priceRange = getPriceRangeFromProduct(product);

  // If all prices are 0 and product has a display_price fallback, use it
  if (priceRange.min === 0 && priceRange.max === 0 && product.display_price) {
    return product.display_price.replace(/\s*USD$/, "");
  }

  // If all prices are 0, return zero
  if (priceRange.min === 0 && priceRange.max === 0) {
    return formatUSD(0);
  }

  // If all prices are the same, show single price
  if (priceRange.min === priceRange.max) {
    return formatUSD(priceRange.min * 100);
  }

  // If prices differ, show range
  return `${formatUSD(priceRange.min * 100)} – ${formatUSD(priceRange.max * 100)}`;
}

// Helper function to get numeric price range for schema markup
function getPriceRange(product) {
  if (!product) {
    return { min: 0, max: 0 };
  }

  // Use utility function to get price range
  return getPriceRangeFromProduct(product);
}

// Allow importing in Node.js (Jest tests) while keeping browser globals
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    getPriceDisplay,
    getPriceRange,
    renderRetiredProduct,
    checkFormComplete,
    isSticker,
    resetZoom,
    updateColorImage,
    updateSizes,
  };
}

// Expose functions to window for inline event handlers when loaded as ES6 module
if (typeof window !== "undefined") {
  window.updatePrice = updatePrice;
  window.updateColorAndPrice = updateColorAndPrice;
  window.checkFormComplete = checkFormComplete;
  window.addToCart = addToCart;
  window.showPreviousImage = showPreviousImage;
  window.showNextImage = showNextImage;
}
