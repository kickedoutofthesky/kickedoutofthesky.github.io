/**
 * @jest-environment jsdom
 */

const fs = require("fs");
const path = require("path");

const NAVBAR_HTML = fs.readFileSync(path.join(__dirname, "../../navbar.html"), "utf8");
const LOADER = path.join(__dirname, "../navbar-loader.js");

async function loadNavbarPage() {
  document.body.innerHTML = '<div id="category-filter"></div>';
  global.fetch = jest.fn().mockResolvedValue({ ok: true, text: () => Promise.resolve(NAVBAR_HTML) });
  jest.isolateModules(() => {
    require(LOADER);
  });
  await new Promise(resolve => setTimeout(resolve, 0));
}

describe("Store navbar hamburger menu", () => {
  let toggle;
  let nav;

  beforeEach(async () => {
    await loadNavbarPage();
    toggle = document.getElementById("storeMenuToggle");
    nav = document.getElementById("storeNav");
  });

  test("renders the toggle closed with the Music, Videos, Merch, Orders, Contact links in order", () => {
    expect(toggle.getAttribute("aria-label")).toBe("Toggle menu");
    expect(toggle.getAttribute("aria-controls")).toBe("storeNav");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(nav.classList.contains("is-open")).toBe(false);
    expect([...nav.querySelectorAll("a")].map(a => a.getAttribute("href"))).toEqual([
      "/#music",
      "/#videos",
      "/store/index.html",
      "/store/order-status.html",
      "/#contact",
    ]);
  });

  test("keeps the cart badge in the bar rather than in the menu", () => {
    expect(document.querySelector("#navbarMain #cart-badge")).not.toBeNull();
    expect(nav.querySelector("#cart-badge")).toBeNull();
    expect(document.querySelectorAll("#navbarMain .nav-link")).toHaveLength(3);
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
