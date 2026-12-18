/**
 * @jest-environment jsdom
 */

describe("Happy Ever After Button", () => {
  const RELEASE = "2027-01-15T00:00:00Z";

  function textAt(iso) {
    jest.useFakeTimers("modern");
    jest.setSystemTime(new Date(iso));
    document.body.innerHTML =
      '<a class="happy-ever-after-btn btn-outline" href="https://listen.kickedoutofthesky.com/happyeverafter"></a>';
    jest.isolateModules(() => {
      require("../happy-ever-after-button.js");
    });
    jest.useRealTimers();
    return document.querySelector(".happy-ever-after-btn").textContent;
  }

  test('shows "Pre-save Happy Ever After" before the release date', () => {
    expect(textAt("2027-01-14T23:59:59Z")).toBe("Pre-save Happy Ever After");
  });

  test('shows "Listen to Happy Ever After" on the release date', () => {
    expect(textAt(RELEASE)).toBe("Listen to Happy Ever After");
  });

  test('shows "Listen to Happy Ever After" after the release date', () => {
    expect(textAt("2027-01-20T12:00:00Z")).toBe("Listen to Happy Ever After");
  });
});
