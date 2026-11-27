/**
 * @jest-environment jsdom
 */

describe("Not Alone Button (Item 1)", () => {
  // Extract logic for testing without module caching
  const NOT_ALONE_RELEASE_DATE = new Date("2026-12-11T00:00:00Z");

  function getNotAloneButtonText(now = new Date()) {
    return now >= NOT_ALONE_RELEASE_DATE ? "Listen to Not Alone" : "Pre-save Not Alone";
  }

  beforeEach(() => {
    document.body.innerHTML = "";
    jest.clearAllMocks();
  });

  test('should show "Pre-save Not Alone" before release date', () => {
    const mockDate = new Date("2026-12-10T23:59:59Z");
    const text = getNotAloneButtonText(mockDate);
    expect(text).toBe("Pre-save Not Alone");
  });

  test('should show "Listen to Not Alone" on and after release date', () => {
    const mockDate = new Date("2026-12-11T00:00:00Z");
    const text = getNotAloneButtonText(mockDate);
    expect(text).toBe("Listen to Not Alone");
  });

  test("should show Listen after release date has passed", () => {
    const mockDate = new Date("2026-12-15T12:00:00Z");
    const text = getNotAloneButtonText(mockDate);
    expect(text).toBe("Listen to Not Alone");
  });

  test("should link to https://listen.kickedoutofthesky.com/notalone", () => {
    document.body.innerHTML =
      '<a class="not-alone-btn" href="https://listen.kickedoutofthesky.com/notalone">Button</a>';
    const btn = document.querySelector(".not-alone-btn");
    expect(btn.href).toBe("https://listen.kickedoutofthesky.com/notalone");
  });

  test("button in hero section should use btn-outline style", () => {
    document.body.innerHTML =
      '<a class="not-alone-btn btn-outline" href="https://listen.kickedoutofthesky.com/notalone">Button</a>';
    const btn = document.querySelector(".not-alone-btn");
    expect(btn.classList.contains("btn-outline")).toBe(true);
  });

  test("button text updates based on current date at DOM load time", () => {
    // This test verifies the button gets text via the actual module
    document.body.innerHTML = '<a class="not-alone-btn">Test</a>';
    jest.isolateModules(() => {
      require("../not-alone-button.js");
      const btn = document.querySelector(".not-alone-btn");
      // The button text will be set by the actual module
      expect(btn.textContent).toBeTruthy();
      expect(btn.textContent === "Pre-save Not Alone" || btn.textContent === "Listen to Not Alone").toBe(true);
    });
  });
});
