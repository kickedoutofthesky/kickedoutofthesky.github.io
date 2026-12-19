/**
 * Navbar Loader - Loads shared navbar into all pages
 * Handles path adjustments based on page location
 */

// Start the request straight away so the header is ready as soon as the DOM is
const navbarRequest = fetch("/navbar.html?v=6bd81710eb").then(response => {
  if (!response.ok) throw new Error("Failed to load navbar");
  return response.text();
});

function domReady() {
  if (document.readyState !== "loading") return Promise.resolve();
  return new Promise(resolve => document.addEventListener("DOMContentLoaded", resolve, { once: true }));
}

async function loadNavbar() {
  try {
    const [navbarHtml] = await Promise.all([navbarRequest, domReady()]);

    // Create a temporary container
    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = navbarHtml;

    // Insert navbar at the beginning of body
    document.body.insertBefore(tempDiv.firstElementChild, document.body.firstChild);

    // The homepage scrolls to its own sections instead of loading "/" again
    if (isHome()) useInPageLinks();

    // Initialize cart badge
    updateCartBadge();

    // Hamburger menu for phones
    initMenu();
    markCurrentPage();

    // Transparent over the hero, solid after scrolling (homepage only)
    if (isHome()) initHomeScroll();

    // Listen for storage changes (cart updates from other tabs)
    window.addEventListener("storage", updateCartBadge);

    // Keep the merch page's sticky category bar directly below the navbar
    pinCategoryFilter();
  } catch (error) {
    console.error("Error loading navbar:", error);
  }
}

// Highlights the menu link for the page being viewed (store pages count as Merch)
function markCurrentPage() {
  const path = window.location.pathname;
  let target = null;
  if (path.endsWith("/order-status.html")) target = "/store/order-status.html";
  else if (path.startsWith("/store/") && !path.endsWith("/cart.html")) target = "/store/index.html";
  if (!target) return;
  const link = document.querySelector(`#navbarMain #siteNav a[href="${target}"]`);
  if (link) link.setAttribute("aria-current", "page");
}

function isHome() {
  return document.body.classList.contains("home");
}

function useInPageLinks() {
  document.querySelectorAll('#navbarMain a[href^="/#"]').forEach(a => {
    a.setAttribute("href", a.getAttribute("href").slice(1));
  });
  const logo = document.querySelector("#navbarMain .brand-link");
  if (logo) logo.setAttribute("href", "#top");
}

/**
 * The header turns solid after scrolling 40px (CSS: body.home #navbarMain.is-solid).
 */
function initHomeScroll() {
  const header = document.getElementById("navbarMain");
  if (!header) return;
  // Menu link for each homepage section (Merch leads to the store page)
  const sectionLinks = {
    music: "#music",
    videos: "#videos",
    about: "#about",
    merch: "/store/index.html",
    contact: "#contact",
  };
  const sections = Object.keys(sectionLinks)
    .map(id => ({ el: document.getElementById(id), href: sectionLinks[id] }))
    .filter(s => s.el);
  const onScroll = () => {
    header.classList.toggle("is-solid", window.scrollY > 40);
    // The section being read is the last one whose top has passed a line a third of the way down
    const line = window.innerHeight / 3;
    let active = null;
    sections.forEach(s => {
      if (s.el.getBoundingClientRect().top <= line) active = s;
    });
    header.querySelectorAll("#siteNav a").forEach(a => {
      if (active && a.getAttribute("href") === active.href) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
}

/**
 * Phone menu. Closes on link tap, Escape, the toggle again, or when the screen grows to desktop width.
 */
function initMenu() {
  const header = document.getElementById("navbarMain");
  const toggle = document.getElementById("menuToggle");
  const nav = document.getElementById("siteNav");
  if (!toggle || !nav) return;

  function setMenu(open) {
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    if (header) header.classList.toggle("menu-open", open);
  }

  toggle.addEventListener("click", () => {
    setMenu(toggle.getAttribute("aria-expanded") !== "true");
  });
  nav.addEventListener("click", e => {
    if (e.target.closest("a")) setMenu(false);
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") setMenu(false);
  });
  if (typeof window.matchMedia === "function") {
    window.matchMedia("(min-width: 768px)").addEventListener("change", e => {
      if (e.matches) setMenu(false);
    });
  }
}

/**
 * Update cart badge count from localStorage
 */
function updateCartBadge() {
  try {
    const cart = JSON.parse(localStorage.getItem("kots_cart")) || [];
    const totalItems = cart.reduce((sum, item) => sum + (item.quantity || 0), 0);
    const badge = document.getElementById("cart-badge");
    if (badge) {
      badge.style.display = totalItems > 0 ? "flex" : "none";
      badge.textContent = totalItems;
    }
    const cartLink = document.querySelector("#navbarMain .header-cart");
    if (cartLink) {
      cartLink.setAttribute(
        "aria-label",
        totalItems > 0 ? `Cart, ${totalItems} ${totalItems === 1 ? "item" : "items"}` : "Cart"
      );
    }
  } catch (e) {
    console.error("Error updating cart badge:", e);
  }
}

/**
 * The navbar is position: sticky, so page content flows below it on its own (no padding to compute).
 * Only the merch page's sticky category bar needs to know the navbar height for its `top`. A
 * ResizeObserver tracks real navbar size changes, unlike window resize events, which mobile
 * browsers fire constantly while their toolbars collapse and expand.
 */
function pinCategoryFilter() {
  const navbar = document.getElementById("navbarMain");
  const categoryFilter = document.getElementById("category-filter");
  if (!navbar || !categoryFilter) return;

  const update = () => {
    categoryFilter.style.top = navbar.offsetHeight + "px";
  };
  update();
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(update).observe(navbar);
  }
}

loadNavbar();
