/**
 * @jest-environment jsdom
 */

const fs = require("fs");
const path = require("path");

const NAVBAR_HTML = fs.readFileSync(path.join(__dirname, "../../navbar.html"), "utf8");
const LOADER = path.join(__dirname, "../navbar-loader.js");

async function loadNavbarPage({ home = false, cart = null } = {}) {
  document.body.className = home ? "home" : "";
  document.body.innerHTML = '<div id="category-filter"></div>';
  localStorage.clear();
  if (cart) localStorage.setItem("kots_cart", JSON.stringify(cart));
  global.fetch = jest.fn().mockResolvedValue({ ok: true, text: () => Promise.resolve(NAVBAR_HTML) });
  jest.isolateModules(() => {
    require(LOADER);
  });
  await new Promise(resolve => setTimeout(resolve, 0));
}

describe("Shared navbar hamburger menu", () => {
  let toggle;
  let nav;

  beforeEach(async () => {
    await loadNavbarPage();
    toggle = document.getElementById("menuToggle");
    nav = document.getElementById("siteNav");
  });

  test("renders the toggle closed with the Music, Videos, About, Merch, Orders, Contact links in order", () => {
    expect(toggle.getAttribute("aria-label")).toBe("Toggle menu");
    expect(toggle.getAttribute("aria-controls")).toBe("siteNav");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(nav.classList.contains("is-open")).toBe(false);
    expect([...nav.querySelectorAll("a")].map(a => a.getAttribute("href"))).toEqual([
      "/#music",
      "/#videos",
      "/#about",
      "/store/index.html",
      "/store/order-status.html",
      "/#contact",
    ]);
  });

  test("keeps the cart badge in the bar rather than in the menu", () => {
    expect(document.querySelector("#navbarMain .header-cart #cart-badge")).not.toBeNull();
    expect(nav.querySelector("#cart-badge")).toBeNull();
  });

  test("opens on toggle click and closes on a second click", () => {
    toggle.click();
    expect(nav.classList.contains("is-open")).toBe(true);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(document.getElementById("navbarMain").classList.contains("menu-open")).toBe(true);

    toggle.click();
    expect(nav.classList.contains("is-open")).toBe(false);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(document.getElementById("navbarMain").classList.contains("menu-open")).toBe(false);
  });

  test("closes when a link is tapped", () => {
    toggle.click();
    nav.querySelector("a").addEventListener("click", e => e.preventDefault());
    nav.querySelector("a").click();
    expect(nav.classList.contains("is-open")).toBe(false);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });

  test("closes on Escape", () => {
    toggle.click();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(nav.classList.contains("is-open")).toBe(false);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });

  test("ignores other keys", () => {
    toggle.click();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
    expect(nav.classList.contains("is-open")).toBe(true);
  });
});

describe("Shared navbar on the homepage and cart count", () => {
  test("homepage uses in-page links and turns solid after scrolling 40px", async () => {
    await loadNavbarPage({ home: true });
    const header = document.getElementById("navbarMain");
    expect([...document.querySelectorAll("#siteNav a")].map(a => a.getAttribute("href"))).toEqual([
      "#music",
      "#videos",
      "#about",
      "/store/index.html",
      "/store/order-status.html",
      "#contact",
    ]);
    expect(document.querySelector(".brand-link").getAttribute("href")).toBe("#top");
    expect(header.classList.contains("is-solid")).toBe(false);

    window.scrollY = 41;
    window.dispatchEvent(new Event("scroll"));
    expect(header.classList.contains("is-solid")).toBe(true);
    window.scrollY = 0;
    window.dispatchEvent(new Event("scroll"));
    expect(header.classList.contains("is-solid")).toBe(false);
  });

  test("store pages keep root links and never get is-solid", async () => {
    await loadNavbarPage();
    expect(document.querySelector("#siteNav a").getAttribute("href")).toBe("/#music");
    expect(document.querySelector(".brand-link").getAttribute("href")).toBe("/");
    window.scrollY = 100;
    window.dispatchEvent(new Event("scroll"));
    expect(document.getElementById("navbarMain").classList.contains("is-solid")).toBe(false);
  });

  test("shows the cart count and labels the cart link", async () => {
    await loadNavbarPage({ cart: [{ quantity: 2 }, { quantity: 1 }] });
    const badge = document.getElementById("cart-badge");
    expect(badge.textContent).toBe("3");
    expect(badge.style.display).toBe("flex");
    expect(document.querySelector(".header-cart").getAttribute("aria-label")).toBe("Cart, 3 items");
  });

  test("labels the cart link with no count when the cart is empty", async () => {
    await loadNavbarPage();
    expect(document.getElementById("cart-badge").style.display).toBe("none");
    expect(document.querySelector(".header-cart").getAttribute("aria-label")).toBe("Cart");
  });
});

describe("Current page highlight", () => {
  const current = () =>
    [...document.querySelectorAll('#siteNav a[aria-current="page"]')].map(a => a.textContent.trim());

  test.each([
    ["/store/index.html", ["Merch"]],
    ["/store/product.html", ["Merch"]],
    ["/store/order-status.html", ["Orders"]],
    ["/store/cart.html", []],
    ["/", []],
  ])("marks the right link at %s", async (url, expected) => {
    window.history.pushState({}, "", url);
    await loadNavbarPage();
    expect(current()).toEqual(expected);
  });
});
