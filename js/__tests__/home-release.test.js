/**
 * @jest-environment jsdom
 */

const fs = require("fs");
const path = require("path");

const HOME_JS = fs.readFileSync(path.join(__dirname, "../home.js"), "utf8");
const HAPPY_EVER_AFTER_URL = "https://listen.kickedoutofthesky.com/happyeverafter";

function loadHomeAt(iso) {
  jest.setSystemTime(new Date(iso));
  document.body.innerHTML = `
    <section id="hero">
      <p id="heroLabel" class="label">NEW SINGLE</p>
      <p id="heroTitle" class="hero-title">HAPPY EVER AFTER</p>
      <p id="heroDate" class="hero-date">OUT JANUARY 15</p>
      <div id="countdown" class="countdown is-pending">
        <div aria-hidden="true">
          <span id="cdDays">00</span><span id="cdHours">00</span><span id="cdMins">00</span><span id="cdSecs">00</span>
        </div>
        <p id="countdownText" class="sr-only"></p>
      </div>
      <div class="hero-actions"><a id="heroCta" class="btn-main" href="${HAPPY_EVER_AFTER_URL}">Pre-save</a></div>
    </section>
    <div id="tickerTrack"></div>
    <p id="featureLabel">OUT NOW</p>
    <a id="featureCta" href="https://listen.kickedoutofthesky.com/betterpartofme">Listen</a>
  `;
  window.matchMedia = jest.fn().mockReturnValue({ matches: false, addEventListener: jest.fn() });

  window.eval(HOME_JS);
}

const $ = id => document.getElementById(id);

describe("Homepage hero release state (Happy Ever After)", () => {
  beforeEach(() => jest.useFakeTimers("modern"));
  afterEach(() => jest.useRealTimers());

  test("before release: NEW SINGLE, date line, Pre-save and pre-save ticker", () => {
    loadHomeAt("2027-01-14T23:59:59Z");
    expect($("heroLabel").textContent).toBe("NEW SINGLE");
    expect($("heroTitle").textContent).toBe("HAPPY EVER AFTER");
    expect($("heroDate").hidden).toBe(false);
    expect($("heroDate").textContent).toBe("OUT JANUARY 15");
    expect($("heroCta").textContent).toBe("Pre-save");
    expect($("heroCta").getAttribute("href")).toBe(HAPPY_EVER_AFTER_URL);
    expect($("tickerTrack").dataset.text).toBe("HAPPY EVER AFTER \u2736 OUT 15.01.2027 \u2736 PRE-SAVE NOW \u2736");
  });

  test("from release: OUT NOW, no date line, Listen and out-now ticker", () => {
    loadHomeAt("2027-01-15T00:00:00Z");
    expect($("heroLabel").textContent).toBe("OUT NOW");
    expect($("heroDate").hidden).toBe(true);
    expect($("heroCta").textContent).toBe("Listen");
    expect($("heroCta").getAttribute("href")).toBe(HAPPY_EVER_AFTER_URL);
    expect($("tickerTrack").dataset.text).toBe("HAPPY EVER AFTER \u2736 OUT NOW \u2736");
  });

  const digits = () => ["cdDays", "cdHours", "cdMins", "cdSecs"].map(id => $(id).textContent).join(":");

  test("counts down in two-digit days, hours, minutes and seconds a few days out", () => {
    loadHomeAt("2027-01-11T21:56:55.400Z");
    expect($("countdown").hidden).toBe(false);
    expect($("countdown").classList.contains("is-pending")).toBe(false);
    // 3d 2h 3m 4.6s left; partial seconds round up
    expect(digits()).toBe("03:02:03:05");
    expect($("countdownText").textContent).toBe("Happy Ever After is out in 3 days");

    jest.advanceTimersByTime(600);
    expect(digits()).toBe("03:02:03:04");
    jest.advanceTimersByTime(5000);
    expect(digits()).toBe("03:02:02:59");
  });

  test("screen-reader text changes at most once a minute", () => {
    loadHomeAt("2027-01-14T22:58:30Z");
    expect($("countdownText").textContent).toBe("Happy Ever After is out in 1 hour");
    const values = new Set();
    for (let i = 0; i < 60; i++) {
      jest.advanceTimersByTime(1000);
      values.add($("countdownText").textContent);
    }
    expect(values.size).toBeLessThanOrEqual(2);
    jest.setSystemTime(new Date("2027-01-14T23:59:20Z"));
    jest.advanceTimersByTime(1000);
    expect($("countdownText").textContent).toBe("Happy Ever After is out in less than a minute");
  });

  test("rolls over to the out-now state at release without a reload, never showing 00:00:00:00", () => {
    loadHomeAt("2027-01-14T23:59:57Z");
    expect(digits()).toBe("00:00:00:03");
    const seen = [];
    for (let i = 0; i < 3; i++) {
      jest.advanceTimersByTime(1000);
      if (!$("countdown").hidden) seen.push(digits());
    }
    expect(seen).toEqual(["00:00:00:02", "00:00:00:01"]);
    expect($("countdown").hidden).toBe(true);
    expect($("heroDate").hidden).toBe(true);
    expect($("heroLabel").textContent).toBe("OUT NOW");
    expect($("heroCta").textContent).toBe("Listen");
    expect($("tickerTrack").dataset.text).toBe("HAPPY EVER AFTER \u2736 OUT NOW \u2736");
    // Stops ticking once released
    expect(jest.getTimerCount()).toBe(0);
  });

  test("after release the countdown stays hidden", () => {
    loadHomeAt("2027-01-16T10:00:00Z");
    expect($("countdown").hidden).toBe(true);
    expect($("heroCta").textContent).toBe("Listen");
  });

  test("does not touch the Music section's featured single", () => {
    loadHomeAt("2027-01-05T00:00:00Z");
    expect($("featureLabel").textContent).toBe("OUT NOW");
    expect($("featureCta").textContent).toBe("Listen");
    expect($("featureCta").getAttribute("href")).toBe("https://listen.kickedoutofthesky.com/betterpartofme");
  });
});
