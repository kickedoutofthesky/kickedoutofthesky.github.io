/**
 * @jest-environment jsdom
 */

const fs = require("fs");
const path = require("path");

const HOME_JS = fs.readFileSync(path.join(__dirname, "../home.js"), "utf8");
const NOT_ALONE_URL = "https://listen.kickedoutofthesky.com/notalone";

function loadHomeAt(iso) {
  jest.setSystemTime(new Date(iso));
  document.body.innerHTML = `
    <section id="hero">
      <p id="heroLabel" class="label">NEW SINGLE</p>
      <p id="heroTitle" class="hero-title">NOT ALONE</p>
      <p id="heroDate" class="hero-date">OUT DECEMBER 11</p>
      <div class="hero-actions"><a id="heroCta" class="btn-main" href="${NOT_ALONE_URL}">Pre-save</a></div>
    </section>
    <div id="tickerTrack"></div>
    <p id="featureLabel">OUT NOW</p>
    <a id="featureCta" href="https://listen.kickedoutofthesky.com/betterpartofme">Listen</a>
  `;
  window.matchMedia = jest.fn().mockReturnValue({ matches: false, addEventListener: jest.fn() });

  window.eval(HOME_JS);
}

const $ = id => document.getElementById(id);

describe("Homepage hero release state (Not Alone)", () => {
  beforeEach(() => jest.useFakeTimers("modern"));
  afterEach(() => jest.useRealTimers());

  test("before release: NEW SINGLE, date line, Pre-save and pre-save ticker", () => {
    loadHomeAt("2026-12-10T23:59:59Z");
    expect($("heroLabel").textContent).toBe("NEW SINGLE");
    expect($("heroTitle").textContent).toBe("NOT ALONE");
    expect($("heroDate").hidden).toBe(false);
    expect($("heroDate").textContent).toBe("OUT DECEMBER 11");
    expect($("heroCta").textContent).toBe("Pre-save");
    expect($("heroCta").getAttribute("href")).toBe(NOT_ALONE_URL);
    expect($("tickerTrack").dataset.text).toBe("NOT ALONE \u2736 OUT 11.12.2026 \u2736 PRE-SAVE NOW \u2736");
  });

  test("from release: OUT NOW, no date line, Listen and out-now ticker", () => {
    loadHomeAt("2026-12-11T00:00:00Z");
    expect($("heroLabel").textContent).toBe("OUT NOW");
    expect($("heroDate").hidden).toBe(true);
    expect($("heroCta").textContent).toBe("Listen");
    expect($("heroCta").getAttribute("href")).toBe(NOT_ALONE_URL);
    expect($("tickerTrack").dataset.text).toBe("NOT ALONE \u2736 OUT NOW \u2736");
  });

  test("flips to the out-now state if the page is open at release time", () => {
    loadHomeAt("2026-12-10T23:59:00Z");
    expect($("heroCta").textContent).toBe("Pre-save");
    jest.advanceTimersByTime(2 * 60 * 1000);
    expect($("heroLabel").textContent).toBe("OUT NOW");
    expect($("heroCta").textContent).toBe("Listen");
    expect($("heroDate").hidden).toBe(true);
  });

  test("does not touch the Music section's featured single", () => {
    loadHomeAt("2026-12-01T00:00:00Z");
    expect($("featureLabel").textContent).toBe("OUT NOW");
    expect($("featureCta").textContent).toBe("Listen");
    expect($("featureCta").getAttribute("href")).toBe("https://listen.kickedoutofthesky.com/betterpartofme");
  });
});
