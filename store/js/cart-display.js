// Cart Display & Checkout - New Implementation
/* eslint-disable-next-line no-unused-vars */
/* global cart, updateCartQuantity, removeFromCart, showCartBadgeBurst */

import { formatUSD } from "../../js/money.js";
import { getVariantIdForColorSize } from "./utils/fixtures/product-utilities.js";
import { COUNTRY_NAMES, sortCountries } from "../../js/allowed-countries.js";

let products = [];
let countryCodes = [];
// Names from /api/shipping-countries, keyed by code
let apiCountryNames = {};
let regionNames = null;
try {
  regionNames =
    typeof Intl !== "undefined" && Intl.DisplayNames ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
} catch {
  regionNames = null;
}

// The name shown everywhere (dropdown, "Shipping to …", messages): API name, then our list, then the
// browser's English region name, then the code
function getCountryName(code) {
  if (!code) return "";
  if (apiCountryNames[code]) return apiCountryNames[code];
  if (COUNTRY_NAMES[code]) return COUNTRY_NAMES[code];
  try {
    const name = regionNames && regionNames.of(code);
    if (name && name !== code) return name;
  } catch {
    // Invalid region code
  }
  return code;
}
let isCheckingOut = false;
let currentSubtotalCents = 0;
let currentShippingCost = null;
let shippingCalculationTimeout = null;
let shippingRequestId = 0;
// True only when the backend says it can't ship to the selected country
let shippingUnavailable = false;
// Track whether the one-line view is currently shown
let showingCountryLine = false;

// Make sure cart is ready before displaying
function waitForCart(callback) {
  if (typeof cart !== "undefined" && cart) {
    callback();
  } else {
    setTimeout(() => waitForCart(callback), 100);
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  // Wait for cart to be ready
  waitForCart(async () => {
    // Force reload cart from localStorage to ensure we have latest items
    if (typeof cart !== "undefined" && cart && typeof cart.loadCart === "function") {
      cart.items = cart.loadCart();
    }

    await loadProducts();
    await loadCountries();
    displayCart();
    setupCountrySelector();
    setupCheckout();
  });
});

async function loadProducts() {
  try {
    const response = await fetch("./data/products.json");
    if (!response.ok) throw new Error("Failed to load products");
    const data = await response.json();
    // products.json is { _generated, products: [...] } (older copies were a bare array)
    products = Array.isArray(data) ? data : data.products;
  } catch (error) {
    console.error("Error loading products:", error);
  }
}

async function loadCountries() {
  try {
    // Try to load from API first
    const baseUrl = window.__API_URL__;
    if (baseUrl) {
      const response = await fetch(`${baseUrl}/api/shipping-countries`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });

      if (response.ok) {
        const data = await response.json();
        if (data.countries && Array.isArray(data.countries)) {
          countryCodes = data.countries.map(c => c.code);
          apiCountryNames = {};
          data.countries.forEach(c => {
            if (c.code && typeof c.name === "string" && c.name.trim()) apiCountryNames[c.code] = c.name.trim();
          });
          populateCountrySelect();
          return;
        }
      }
    }

    // Fall back to local allowed countries if API fails
    console.warn("Failed to load countries from API, using fallback list");
    countryCodes = Object.keys(COUNTRY_NAMES);
    populateCountrySelect();
  } catch (error) {
    console.error("Error loading countries:", error);
    // Fall back to local list on any error
    countryCodes = Object.keys(COUNTRY_NAMES);
    populateCountrySelect();
  }
}

function populateCountrySelect() {
  const select = document.getElementById("shipping-country");
  if (!select) return;

  // Priority countries first, then alphabetical by the name shown
  const sorted = sortCountries(countryCodes, getCountryName);

  // Add all countries as options
  sorted.forEach(code => {
    const option = document.createElement("option");
    option.value = code;
    option.textContent = getCountryName(code);
    select.appendChild(option);
  });
}

const FIELD_MESSAGES = {
  country: { field: "shipping-country", message: "country-error", text: "Choose a shipping country" },
  terms: { field: "terms-checkbox", message: "terms-error", text: "Please tick to agree to the terms" },
};

function setFieldProblem(name, hasProblem) {
  const { field, message, text } = FIELD_MESSAGES[name];
  const fieldEl = document.getElementById(field);
  const messageEl = document.getElementById(message);
  if (fieldEl) {
    if (hasProblem) fieldEl.setAttribute("aria-invalid", "true");
    else fieldEl.removeAttribute("aria-invalid");
  }
  if (messageEl) messageEl.textContent = hasProblem ? text : "";
}

// Problems are only shown after a checkout attempt; each clears as soon as its field is fixed
function clearFixedFieldProblems() {
  const select = document.getElementById("shipping-country");
  const termsCheckbox = document.getElementById("terms-checkbox");
  if (select && select.value !== "") setFieldProblem("country", false);
  if (termsCheckbox && termsCheckbox.checked) setFieldProblem("terms", false);
}

function updateCheckoutButtonState() {
  const checkoutBtn = document.getElementById("checkout-btn");
  if (!checkoutBtn) return;

  // Stays clickable when the country or terms are missing; clicking explains what's needed
  checkoutBtn.disabled = shippingUnavailable || isCheckingOut;
  clearFixedFieldProblems();
}

/** Flags a missing country and/or unticked terms next to the fields. Returns true if anything is missing. */
function showMissingCheckoutFields() {
  const select = document.getElementById("shipping-country");
  const termsCheckbox = document.getElementById("terms-checkbox");
  const missingCountry = !select || select.value === "";
  const missingTerms = !termsCheckbox || !termsCheckbox.checked;
  setFieldProblem("country", missingCountry);
  setFieldProblem("terms", missingTerms);

  const first = missingCountry ? select : missingTerms ? termsCheckbox : null;
  if (first) {
    if (missingCountry) hideCountryLine();
    const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    first.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    first.focus({ preventScroll: true });
  }
  return Boolean(first);
}

// Resolve cart items to Printful sync variant IDs; items that can't be resolved are skipped
// Cart lines in the shape the tracking helpers expect (content_id = variant id, price in cents)
function getCartTrackingItems() {
  if (!cart || !Array.isArray(cart.items)) return [];
  return cart.items
    .map(item => {
      const product = products.find(p => p.product_key === item.productKey);
      if (!product) return null;
      const variantId = getVariantIdForColorSize(product, item.color, item.size);
      if (!variantId) return null;
      return {
        id: variantId,
        name: product.display_name || product.title,
        priceCents: cart.getPriceForVariant(product, item.color, item.size) || 0,
        quantity: item.quantity,
      };
    })
    .filter(item => item !== null);
}

// Longest we hold the redirect to Stripe so the pixels can send InitiateCheckout
const TRACKING_REDIRECT_DELAY_MS = 300;

function getCartVariantItems() {
  if (!cart || !Array.isArray(cart.items)) return [];
  return cart.items
    .map(item => {
      const product = products.find(p => p.product_key === item.productKey);
      if (!product) return null;

      const variantId = getVariantIdForColorSize(product, item.color, item.size);
      if (!variantId) return null;

      return { variantId, quantity: item.quantity };
    })
    .filter(item => item !== null);
}

const SHIPPING_UNAVAILABLE_PHRASES = [
  "shipping to this country",
  "has been disabled",
  "is not supported",
  "can't ship",
  "not possible",
  "carrier restrictions",
];

// The API's "unavailable" code, or Printful's wording for a destination it won't ship to
function isUnsupportedDestination(apiError, code) {
  if (code === "SHIPPING_UNAVAILABLE") return true;
  const message = String(apiError || "")
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'");
  return SHIPPING_UNAVAILABLE_PHRASES.some(phrase => message.includes(phrase));
}

function setShippingUnavailable(value) {
  shippingUnavailable = value;
  if (value) {
    // If shipping is unavailable, show dropdown with error message
    hideCountryLine();
  } else if (showingCountryLine) {
    // If it was unavailable but now it's available, show line if we were showing it before
    const select = document.getElementById("shipping-country");
    if (select && select.value) {
      showCountryLine(select.value);
    }
  }
  updateShippingToLine();
  updateCheckoutButtonState();
}

async function calculateShippingEstimate(country) {
  if (shippingCalculationTimeout) {
    clearTimeout(shippingCalculationTimeout);
    shippingCalculationTimeout = null;
  }

  // Invalidates any in-flight request so its response is ignored
  const requestId = ++shippingRequestId;

  const items = getCartVariantItems().map(item => ({
    variant_id: Number(item.variantId),
    quantity: item.quantity,
  }));

  // Without items the backend falls back to a one-tee estimate, which would be misleading
  if (!country || items.length === 0) {
    currentShippingCost = null;
    updateShippingEstimateDisplay();
    setShippingUnavailable(false);
    return;
  }

  // Show loading state
  const shippingEl = document.getElementById("shipping-estimate");
  if (shippingEl) {
    shippingEl.textContent = "Calculating...";
    shippingEl.style.color = "";
  }
  setEstimatedTotal(null);

  try {
    const backendUrl = window.__API_URL__;
    const response = await fetch(`${backendUrl}/api/calculate-shipping`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ country, items }),
    });

    const data = await response.json().catch(() => ({}));

    if (requestId !== shippingRequestId) return;

    // SHIPPING_UNAVAILABLE may come with any status, so check it before response.ok
    if (!response.ok || data.code === "SHIPPING_UNAVAILABLE") {
      const apiError = data.error || data.message;
      console.warn(`API error (POST /api/calculate-shipping): ${response.status} - ${apiError}`);
      currentShippingCost = null;

      const unavailable = isUnsupportedDestination(apiError, data.code);
      const isBadCartData = !unavailable && /quantity for variant|must have a variant_id/i.test(apiError || "");
      if (isBadCartData) {
        console.error("Shipping estimate rejected cart data:", apiError, items);
        updateShippingEstimateDisplay();
      } else {
        updateShippingEstimateDisplay(
          unavailable ? "We can't ship to this country." : "Shipping will be calculated at checkout."
        );
      }
      setShippingUnavailable(unavailable);
      return;
    }

    // Options are sorted cheapest first
    const amount = data.shipping_options?.[0]?.shipping_rate_data?.fixed_amount?.amount;
    if (amount !== undefined) {
      currentShippingCost = amount;
      updateShippingEstimateDisplay();
      setShippingUnavailable(false);
      return;
    }

    currentShippingCost = null;
    updateShippingEstimateDisplay("Shipping will be calculated at checkout.");
    setShippingUnavailable(false);
  } catch (error) {
    if (requestId !== shippingRequestId) return;
    console.error("Shipping calculation error:", error);
    currentShippingCost = null;
    updateShippingEstimateDisplay("Shipping will be calculated at checkout.");
    setShippingUnavailable(false);
  }
}

function setEstimatedTotal(shippingCents) {
  const totalEl = document.getElementById("estimated-total");
  if (!totalEl) return;
  totalEl.textContent = shippingCents === null ? "—" : formatUSD(currentSubtotalCents + shippingCents);
}

function updateShippingEstimateDisplay(message = null, neutralText = null) {
  const shippingEl = document.getElementById("shipping-estimate");
  if (!shippingEl) return;
  setEstimatedTotal(neutralText || message ? null : currentShippingCost);

  if (neutralText) {
    shippingEl.textContent = neutralText;
    shippingEl.style.color = "";
  } else if (message) {
    shippingEl.textContent = message;
    shippingEl.style.color = "#ff6b6b";
  } else if (currentShippingCost !== null) {
    shippingEl.textContent = formatUSD(currentShippingCost);
    shippingEl.style.color = "";
  } else {
    shippingEl.textContent = "—";
    shippingEl.style.color = "";
  }
}

// Re-estimates 300ms after the last change, using the country selected at that moment
function debouncedCalculateShipping() {
  if (shippingCalculationTimeout) {
    clearTimeout(shippingCalculationTimeout);
  }

  shippingCalculationTimeout = setTimeout(() => {
    shippingCalculationTimeout = null;
    const select = document.getElementById("shipping-country");
    calculateShippingEstimate(select ? select.value : "");
  }, 300);
}

function setupCountrySelector() {
  const select = document.getElementById("shipping-country");
  const termsCheckbox = document.getElementById("terms-checkbox");
  const changeBtn = document.getElementById("shipping-country-change-btn");

  if (select) {
    // Determine initial country: saved choice first, then locale
    let initialCountry = null;

    try {
      const savedCountry = localStorage.getItem("kots_ship_country");
      // Only use saved country if it's still in the list
      if (savedCountry && countryCodes.includes(savedCountry)) {
        initialCountry = savedCountry;
        console.log(`✓ Cart: Using saved country: ${savedCountry}`);
      }
    } catch {
      console.warn("localStorage unavailable");
    }

    // If no saved country, try locale detection
    if (!initialCountry) {
      const locale = navigator.language || navigator.userLanguage || "";
      const localeCountry = locale.split("-")[1]?.toUpperCase();
      if (localeCountry && countryCodes.includes(localeCountry)) {
        initialCountry = localeCountry;
        console.log(`✓ Cart: Detected country from locale: ${localeCountry}`);
      }
    }

    // Set the value and determine whether to show line or dropdown
    if (initialCountry) {
      select.value = initialCountry;
      showCountryLine(initialCountry);
      calculateShippingEstimate(initialCountry);
    } else {
      hideCountryLine();
    }

    // Change button click handler
    if (changeBtn) {
      changeBtn.addEventListener("click", e => {
        e.preventDefault();
        hideCountryLine();
        select.focus();
      });
    }

    // Dropdown change handler
    select.addEventListener("change", () => {
      if (!isCheckingOut) {
        const selectedCountry = select.value;

        // Save choice to localStorage
        try {
          if (selectedCountry) {
            localStorage.setItem("kots_ship_country", selectedCountry);
            console.log(`✓ Cart: Saved country choice: ${selectedCountry}`);
          }
        } catch {
          console.warn("localStorage unavailable, country not persisted");
        }

        // Clear notices and recalculate
        hideCheckoutError();
        currentShippingCost = null;
        setShippingUnavailable(false);

        if (selectedCountry) {
          // Show one-line view and calculate shipping
          showCountryLine(selectedCountry);
          debouncedCalculateShipping();
        } else {
          // Show dropdown with no estimate
          hideCountryLine();
          updateShippingEstimateDisplay(null, null);
        }
      }
    });
  }

  if (termsCheckbox) {
    termsCheckbox.addEventListener("change", () => {
      updateCheckoutButtonState();
    });
  }

  updateCheckoutButtonState();
}

function showCountryLine(countryCode) {
  const line = document.getElementById("shipping-country-line");
  const dropdown = document.getElementById("shipping-country-dropdown-wrapper");
  const text = document.getElementById("shipping-country-text");

  if (!line || !text) return;

  const countryName = getCountryName(countryCode);

  if (shippingUnavailable) {
    // Show dropdown with error message if country can't be shipped to
    hideCountryLine();
    return;
  }

  text.textContent = `Shipping to ${countryName}`;
  line.style.display = "flex";
  if (dropdown) {
    dropdown.style.display = "none";
  }
  showingCountryLine = true;
}

function hideCountryLine() {
  const line = document.getElementById("shipping-country-line");
  const dropdown = document.getElementById("shipping-country-dropdown-wrapper");

  if (line) {
    line.style.display = "none";
  }
  if (dropdown) {
    dropdown.style.display = "block";
  }
  showingCountryLine = false;
}

function updateShippingToLine() {
  const select = document.getElementById("shipping-country");
  const shippingToEl = document.getElementById("shipping-to-line");

  if (!shippingToEl || !select || !select.value || showingCountryLine) {
    if (shippingToEl) shippingToEl.style.display = "none";
    return;
  }

  const countryName = getCountryName(select.value);
  shippingToEl.innerHTML = shippingUnavailable
    ? `
    <p data-testid="shipping-unavailable" style="margin: 0; color: #ff6b6b; font-size: 0.9rem; line-height: 1.6;">
      We can't ship to <strong>${countryName}</strong>.<br/>
      Please choose a different country to continue.
    </p>
  `
    : `
    <p style="margin: 0; color: #999; font-size: 0.9rem; line-height: 1.6;">
      Shipping to <strong>${countryName}</strong>, calculated at checkout.<br/>
      To ship somewhere else, change the country above before continuing.
    </p>
  `;
  shippingToEl.style.display = "block";
}

function displayCart() {
  const cartItems = document.getElementById("cart-items");
  const cartSummary = document.getElementById("cart-summary");
  const emptyCart = document.getElementById("empty-cart");

  if (!cart || !cart.items || cart.items.length === 0) {
    cartItems.style.display = "none";
    emptyCart.style.display = "block";
    if (cartSummary) cartSummary.style.display = "none";
    return;
  }

  emptyCart.style.display = "none";
  cartItems.style.display = "grid";
  if (cartSummary) cartSummary.style.display = "block";

  cartItems.innerHTML = "";

  cart.items.forEach((item, index) => {
    const product = products.find(p => p.product_key === item.productKey);
    if (!product) return;

    const image = getProductImage(product, item.color);
    const itemIsSticker = product.title.toLowerCase().includes("sticker");
    const pricePerItem = cart.getPriceForVariant(product, item.color, item.size);
    const lineTotal = pricePerItem * item.quantity;

    const itemCard = document.createElement("div");
    itemCard.setAttribute("data-testid", "cart-item");
    itemCard.style.cssText =
      "background: #1a1a1a; padding: 20px; border-radius: 8px; border: 1px solid #262626; display: flex; gap: 20px; cursor: pointer; transition: background 0.2s;";

    const productUrl = `product.html?key=${encodeURIComponent(item.productKey)}&color=${encodeURIComponent(item.color)}&size=${encodeURIComponent(item.size)}&quantity=${item.quantity}`;

    // Make entire card clickable, but let buttons/inputs handle their own clicks
    itemCard.addEventListener("click", e => {
      if (e.target.closest("button") || e.target.closest("input")) return;
      window.location.href = productUrl;
    });
    itemCard.addEventListener("mouseenter", () => {
      itemCard.style.background = "#262626";
    });
    itemCard.addEventListener("mouseleave", () => {
      itemCard.style.background = "#1a1a1a";
    });

    itemCard.innerHTML = `
      <div class="cart-item-image" style="background: #1a1a1a; border-radius: 4px; overflow: hidden;">
        <img loading="lazy" src="${image}" alt="${product.display_name || product.title}" style="width: 100%; height: 100%; object-fit: cover; image-rendering: auto;${itemIsSticker ? " transform: scale(1.75);" : ""}">
      </div>
      <div class="cart-item-details" style="text-align: left;">
        <h4 style="color: #fff; margin-bottom: 8px;" data-testid="item-name">${product.display_name || product.title}</h4>
        <p style="color: #ccc; font-size: 0.9rem; margin: 4px 0;">Color: ${product.variants[item.color]?.label || item.color}</p>
        <p style="color: #ccc; font-size: 0.9rem; margin: 4px 0;">Size: ${item.size}</p>
        <div class="cart-item-qty-row" style="display: flex; gap: 10px; align-items: center; margin-top: 15px;">
          <span class="cart-price" style="color: var(--accent); font-weight: bold;" data-testid="item-price">${formatUSD(pricePerItem)}</span>
          <span class="cart-op" style="color: #ccc;">×</span>
          <button class="cart-qty-btn" onclick="updateCartQuantity(${index}, ${item.quantity - 1})" style="background: #3a3a3a; color: #fff; border: none; width: 22px; height: 22px; padding: 0; cursor: pointer; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.65rem; line-height: 1;"><i class="fas fa-minus" style="font-size: 0.55rem;"></i></button>
          <input type="text" class="quantity-input cart-qty-input" data-testid="quantity-input" value="${item.quantity}" readonly style="width: 50px; padding: 5px; background: #1a1a1a; color: #fff; border: 1px solid #333; text-align: center; border-radius: 4px;">
          <button class="cart-qty-btn" onclick="updateCartQuantity(${index}, ${item.quantity + 1})" style="background: #3a3a3a; color: #fff; border: none; width: 22px; height: 22px; padding: 0; cursor: pointer; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.65rem; line-height: 1;"><i class="fas fa-plus" style="font-size: 0.55rem;"></i></button>
          <span class="cart-item-line-total" style="display: flex; align-items: center; gap: 10px; margin-left: auto;">
            <span class="cart-op" style="color: #ccc;">=</span>
            <span class="cart-price" style="color: var(--accent); font-weight: bold;" data-testid="item-line-total">${formatUSD(lineTotal)}</span>
            <button class="cart-remove-btn" aria-label="Remove ${product.display_name || product.title}" onclick="removeFromCart(${index})" data-testid="remove-item" style="background: none; color: #fff; border: none; padding: 8px 0 8px 12px; cursor: pointer; font-size: 1.1rem;"><i class="fas fa-trash"></i></button>
          </span>
        </div>
      </div>
    `;

    cartItems.appendChild(itemCard);
  });

  // Update subtotal display
  updateSubtotalDisplay();
}

function updateSubtotalDisplay() {
  const subtotalEl = document.getElementById("subtotal");
  if (!subtotalEl) return;

  // Calculate subtotal from cart items
  let subtotalCents = 0;
  cart.items.forEach(item => {
    const product = products.find(p => p.product_key === item.productKey);
    if (product) {
      const price = cart.getPriceForVariant(product, item.color, item.size);
      subtotalCents += price * item.quantity;
    }
  });

  subtotalEl.textContent = formatUSD(subtotalCents);
  currentSubtotalCents = subtotalCents;
  setEstimatedTotal(currentShippingCost);
}

function updateCartQuantity(index, quantity) {
  if (quantity <= 0) {
    removeFromCart(index);
  } else {
    cart.updateQuantity(index, quantity);
    displayCart();
    showCartBadgeBurst();
    debouncedCalculateShipping();
  }
}

function removeFromCart(index) {
  cart.removeItem(index);
  displayCart();
  showCartBadgeBurst();
  debouncedCalculateShipping();
}

function getProductImage(product, color) {
  // Use color-specific image if available
  if (color && product.variants && product.variants[color] && product.variants[color].image) {
    return product.variants[color].image;
  }
  // Fallback to product image
  return product.image;
}

function setupCheckout() {
  const checkoutBtn = document.getElementById("checkout-btn");
  if (checkoutBtn) {
    checkoutBtn.addEventListener("click", proceedToCheckout);
  }
}

// Coming back from Stripe can restore this page from the back/forward cache with the "Processing..." state frozen in
window.addEventListener("pageshow", event => {
  if (!event.persisted || !isCheckingOut) return;
  isCheckingOut = false;
  const countrySelect = document.getElementById("shipping-country");
  if (countrySelect) countrySelect.disabled = false;
  const checkoutBtn = document.getElementById("checkout-btn");
  if (checkoutBtn) {
    checkoutBtn.disabled = false;
    checkoutBtn.textContent = "Proceed to Checkout";
  }
  updateCheckoutButtonState();
});

function showCheckoutError(errorMessage) {
  const errorEl = document.getElementById("checkout-error");
  const errorTextEl = document.getElementById("checkout-error-text");
  if (errorEl && errorTextEl) {
    errorTextEl.textContent = errorMessage;
    errorEl.style.display = "block";
    // Scroll to error
    errorEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

function hideCheckoutError() {
  const errorEl = document.getElementById("checkout-error");
  if (errorEl) {
    errorEl.style.display = "none";
  }
}

async function proceedToCheckout() {
  // Prevent double-click
  if (isCheckingOut) return;

  hideCheckoutError();

  if (cart.items.length === 0) {
    showCheckoutError("Your cart is empty");
    return;
  }

  const countrySelect = document.getElementById("shipping-country");
  const termsCheckbox = document.getElementById("terms-checkbox");
  if (showMissingCheckoutFields()) return;

  if (shippingUnavailable) {
    showCheckoutError("We can't ship to this country. Please choose a different country.");
    return;
  }

  // Validate cart items before proceeding
  const validation = cart.validateItemsForCheckout(products);
  if (!validation.valid) {
    showCheckoutError("Cannot proceed to checkout:\n\n" + validation.errors.join("\n"));
    console.error("Checkout validation errors:", validation.errors);
    return;
  }

  try {
    isCheckingOut = true;

    // Lock country selector during checkout
    countrySelect.disabled = true;

    // Disable checkout button and show pending state
    const checkoutBtn = document.getElementById("checkout-btn");
    checkoutBtn.disabled = true;
    const originalText = checkoutBtn.textContent;
    checkoutBtn.textContent = "Processing...";

    // Build items for checkout: variant_id and quantity only
    const items = getCartVariantItems().map(item => ({
      variantId: String(item.variantId),
      quantity: item.quantity,
    }));

    if (items.length === 0) {
      throw new Error("No valid cart items");
    }

    // Call backend checkout endpoint
    const backendUrl = window.__API_URL__;
    const tools = window.kotsStoreTracking;
    const eventId = crypto.randomUUID();
    const response = await fetch(`${backendUrl}/api/create-checkout-session`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        items,
        country: countrySelect.value,
        termsAccepted: termsCheckbox.checked,
        ...(tools ? { tracking: tools.buildCheckoutTracking(eventId) } : {}),
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error(
        `API error (POST /api/create-checkout-session): ${response.status} - ${data.error || data.message}`
      );

      // Destination refused (400 SHIPPING_UNAVAILABLE, or the older 422 unsupported_destination). Always our own
      // short message: Printful's error text can be long and lists countries.
      const cannotShip =
        (response.status === 422 && data.code === "unsupported_destination") ||
        (response.status === 400 && data.code === "SHIPPING_UNAVAILABLE");
      if (cannotShip) {
        const countryName = getCountryName(countrySelect.value);
        showCheckoutError(
          `We're not able to ship to ${countryName} right now. Try another destination, or email us and we'll see what we can do.`
        );
      } else {
        showCheckoutError(data.error || data.message || "Checkout failed. Please try again.");
      }

      // Restore UI state on error
      isCheckingOut = false;
      countrySelect.disabled = false;
      checkoutBtn.disabled = false;
      checkoutBtn.textContent = originalText;
      // Keep checkout blocked until another country is chosen
      if (cannotShip) setShippingUnavailable(true);
      return;
    }

    console.log("Checkout response:", data);

    // Redirect to Stripe Checkout Session
    const stripeUrl = data.redirect_url || data.url;
    if (stripeUrl) {
      // Same event_id as in the Stripe metadata, so a later server-side event can be deduplicated
      const sent = tools && tools.trackInitiateCheckout(getCartTrackingItems(), eventId);
      if (sent) await new Promise(resolve => setTimeout(resolve, TRACKING_REDIRECT_DELAY_MS));
      window.location.href = stripeUrl;
    } else {
      throw new Error("No redirect_url provided by server");
    }
  } catch (error) {
    console.error("Checkout error:", error);
    showCheckoutError(error.message || "Checkout failed. Please try again.");

    // Restore UI state on error
    isCheckingOut = false;
    const countrySelect = document.getElementById("shipping-country");
    if (countrySelect) countrySelect.disabled = false;

    const checkoutBtn = document.getElementById("checkout-btn");
    if (checkoutBtn) {
      checkoutBtn.disabled = false;
      checkoutBtn.textContent = "Proceed to Checkout";
    }
  }
}

// Expose functions to global scope for HTML onclick handlers
window.updateCartQuantity = updateCartQuantity;
window.removeFromCart = removeFromCart;

// Allow importing in Node.js (Jest tests) while keeping browser globals
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    getProductImage,
    updateCheckoutButtonState,
  };
}
