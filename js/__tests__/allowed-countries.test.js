/**
 * @jest-environment jsdom
 */

describe("Allowed Countries (Item 3)", () => {
  const { COUNTRY_NAMES, sortCountries } = require("../allowed-countries.js");

  test("should include 190 shippable countries (excluding sanctioned regions)", () => {
    const countryCount = Object.keys(COUNTRY_NAMES).length;
    expect(countryCount).toBe(190);
  });

  test("should include Portugal", () => {
    expect(COUNTRY_NAMES["PT"]).toBe("Portugal");
  });

  test("should not include Bouvet Island", () => {
    expect(COUNTRY_NAMES["BV"]).toBeUndefined();
  });

  test("should not include French Southern Territories", () => {
    expect(COUNTRY_NAMES["TF"]).toBeUndefined();
  });

  test("should not include South Georgia and South Sandwich Islands", () => {
    expect(COUNTRY_NAMES["GS"]).toBeUndefined();
  });

  test("should not include sanctioned countries", () => {
    // Check that common sanctioned countries are not in the list (if they ever were)
    expect(COUNTRY_NAMES["KP"]).toBeUndefined(); // North Korea
    expect(COUNTRY_NAMES["IR"]).toBeUndefined(); // Iran
    expect(COUNTRY_NAMES["SY"]).toBeUndefined(); // Syria
    expect(COUNTRY_NAMES["CU"]).toBeUndefined(); // Cuba
  });

  test("should include priority countries: US, CA, GB, AU, DE, PT", () => {
    expect(COUNTRY_NAMES["US"]).toBeDefined();
    expect(COUNTRY_NAMES["CA"]).toBeDefined();
    expect(COUNTRY_NAMES["GB"]).toBeDefined();
    expect(COUNTRY_NAMES["AU"]).toBeDefined();
    expect(COUNTRY_NAMES["DE"]).toBeDefined();
    expect(COUNTRY_NAMES["PT"]).toBeDefined();
  });

  test("should sort countries with priority at top", () => {
    const allCodes = Object.keys(COUNTRY_NAMES);
    const sorted = sortCountries(allCodes);

    // Priority countries should be first (in order)
    expect(sorted.slice(0, 6)).toEqual(["US", "CA", "GB", "AU", "DE", "PT"]);
  });

  test("should sort remaining countries alphabetically by name", () => {
    const testCodes = ["FR", "AT", "BE"]; // France, Austria, Belgium
    const sorted = sortCountries(testCodes);

    // Should be sorted alphabetically by country name: Austria, Belgium, France
    expect(sorted).toEqual(["AT", "BE", "FR"]);
  });

  test("Portugal should be in priority sort", () => {
    const testCodes = ["FR", "PT", "DE", "IT"];
    const sorted = sortCountries(testCodes);

    // DE and PT are priority, should come first
    expect(sorted.indexOf("PT")).toBeLessThan(sorted.indexOf("FR"));
    expect(sorted.indexOf("DE")).toBeLessThan(sorted.indexOf("FR"));
  });
});
