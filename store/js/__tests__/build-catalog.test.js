const fs = require("fs");
const path = require("path");
const {
  validateConfig,
  buildOutputs,
  displayVariantName,
  findUnconfigured,
  GENERATED_NOTE,
} = require("../../../scripts/lib/catalog-build");
const { buildFromDisk, readSizeGuideNames } = require("../../../scripts/fetch-printful-products");

const ROOT = path.join(__dirname, "..", "..", "..");
const read = rel => JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));
const config = read("store/data/merch.config.json");
const snapshot = read("store/data/printful-snapshot.json");
const products = read("store/data/products.json");

const API_REPO = process.env.API_REPO_PATH || "/Users/christacollar/kickedoutofthesky-store";
const CATALOG_PATH = path.join(API_REPO, "api", "data", "catalog.json");

// A tiny Printful snapshot + config for the failure cases
function sample() {
  const variant = (id, name, color, size, price) => ({
    id,
    variant_id: id + 1000,
    name,
    color,
    size,
    retail_price: price,
    files: [],
  });
  return {
    snapshot: {
      products: [
        {
          id: 1,
          name: "Unisex Tee w/ Logo - DTG",
          thumbnail_url: "https://example.com/t.png",
          sync_variants: [
            variant(11, "Unisex Tee w/ Logo - DTG / Black / S", "Black", "S", "30.00"),
            variant(12, "Unisex Tee w/ Logo - DTG / Black / 2XL", "Black", "2XL", "30.00"),
          ],
        },
        {
          id: 2,
          name: "Die-cut Sticker w/ Logo",
          thumbnail_url: "https://example.com/s.png",
          sync_variants: [variant(21, "Die-cut Sticker w/ Logo / 3″×3″", "", "3″×3″", "5.50")],
        },
      ],
    },
    config: {
      garments: { tee: { name: "Unisex T-shirt" }, sticker: { name: "Die-cut Vinyl Sticker" } },
      products: {
        1: {
          display_name: "Logo Tee",
          title: "Unisex Tee w/ Logo",
          garment: "Tee",
          garment_details: "tee",
          category: "tees",
          sort: 10,
          hidden: false,
          size_guide: "Unisex T-shirt",
          shipping_category: "apparel",
        },
        2: {
          display_name: "Logo Sticker",
          garment: "Sticker",
          garment_details: "sticker",
          category: "stickers",
          sort: 20,
          hidden: false,
          size_guide: null,
          shipping_category: "stickers",
        },
      },
      ignored: {},
    },
  };
}

describe("merch.config.json schema", () => {
  test("the committed config is valid", () => {
    const errors = validateConfig(config, {
      sizeGuides: readSizeGuideNames(),
      imageExists: img => fs.existsSync(path.join(ROOT, "store", img)),
    });
    expect(errors).toEqual([]);
  });

  test("reports bad fields with the product they belong to", () => {
    const { config: c } = sample();
    c.products[1] = { ...c.products[1], display_name: "Unisex Tee w/ Logo", colour: "red", sort: 20 };
    c.products[2] = { ...c.products[2], garment: "Mug", price_override: { S: -1 } };
    delete c.products[2].category;
    const errors = validateConfig(c, { sizeGuides: ["Unisex T-shirt"] }).join("\n");
    expect(errors).toMatch(/products\["1"\]: unknown field "colour"/);
    expect(errors).toMatch(/products\["1"\]: display_name "Unisex Tee w\/ Logo" must not contain "Unisex" or "w\/"/);
    expect(errors).toMatch(/products\["2"\]: missing "category"/);
    expect(errors).toMatch(/products\["2"\]: garment must be one of/);
    expect(errors).toMatch(/products\["2"\]: sort 20 is also used by products\["1"\]/);
    expect(errors).toMatch(/products\["2"\]: price_override must be cents/);
  });

  test("display names must end with their garment word", () => {
    const { config: c } = sample();
    c.products[1].display_name = "Logo Shirt";
    expect(validateConfig(c).join("\n")).toMatch(/"Logo Shirt" must end with its garment "Tee"/);
  });
});

describe("build-catalog failures", () => {
  test("stops when Printful has a product the config doesn't list, naming it", () => {
    const { snapshot: s, config: c } = sample();
    s.products.push({ id: 3, name: "Snapback Hat w/ New Design", sync_variants: [] });
    expect(() => buildOutputs(s, c)).toThrow(/no merch\.config\.json entry[^]*- 3 "Snapback Hat w\/ New Design"/);
  });

  test("stops when a listed product has no display_name (no fallback to the Printful title)", () => {
    const { snapshot: s, config: c } = sample();
    delete c.products[2].display_name;
    expect(findUnconfigured(s, c)).toEqual(['2 "Die-cut Sticker w/ Logo"']);
    expect(() => buildOutputs(s, c)).toThrow(/2 "Die-cut Sticker w\/ Logo"/);
  });

  test("stops when the config lists a product Printful no longer has", () => {
    const { snapshot: s, config: c } = sample();
    c.ignored = { 99: "old" };
    expect(() => buildOutputs(s, c)).toThrow(/has products Printful doesn't[^]*- 99/);
  });

  test("ignored and hidden products are left out of both outputs", () => {
    const { snapshot: s, config: c } = sample();
    c.products[2].hidden = true;
    const out = buildOutputs(s, c);
    expect(out.products.products.map(p => p.product_key)).toEqual(["product_1"]);
    expect(Object.keys(out.catalog).sort()).toEqual(["11", "12", "_generated"]);
    delete c.products[2];
    c.ignored = { 2: "not sold" };
    expect(buildOutputs(s, c).products.products).toHaveLength(1);
  });

  test("price_override replaces Printful's retail price, per size where given", () => {
    const { snapshot: s, config: c } = sample();
    c.products[1].price_override = { "2XL": 3200 };
    const out = buildOutputs(s, c);
    const sizes = out.products.products[0].variants.Black.sizes;
    expect(sizes.S.price_cents).toBe(3000);
    expect(sizes["2XL"].price_cents).toBe(3200);
    expect(out.catalog["12"].price_cents).toBe(3200);
  });
});

describe("colour_names", () => {
  // A trucker-cap style product: Printful colour "Black/ White", shown on the site under the "Black & White" key
  function cap() {
    const { snapshot: s, config: c } = sample();
    s.products.push({
      id: 3,
      name: "Trucker Cap w/ Logo",
      thumbnail_url: "https://example.com/c.png",
      sync_variants: [
        {
          id: 31,
          variant_id: 1031,
          name: "Trucker Cap w/ Logo / One size",
          color: "Black/ White",
          size: "One size",
          retail_price: "22.00",
          files: [],
        },
      ],
    });
    c.garments.trucker = { name: "Trucker Cap" };
    c.products[3] = {
      display_name: "Logo Trucker Cap",
      garment: "Trucker Cap",
      garment_details: "trucker",
      category: "hats",
      sort: 30,
      hidden: false,
      size_guide: null,
      shipping_category: "hats",
    };
    return { s, c };
  }

  test("changes only customer-facing text: the colour label and display_variant_name", () => {
    const { s, c } = cap();
    const plain = buildOutputs(s, c);
    c.colour_names = { "Black/ White": "Black / White" };
    const named = buildOutputs(s, c);

    const before = plain.products.products.find(p => p.product_key === "product_3");
    const after = named.products.products.find(p => p.product_key === "product_3");
    // Key, sizes, variant IDs, prices and images untouched; only a label is added
    expect(Object.keys(after.variants)).toEqual(["Black & White"]);
    const { label, ...rest } = after.variants["Black & White"];
    expect(label).toBe("Black / White");
    expect(rest).toEqual(before.variants["Black & White"]);
    expect(before.variants["Black & White"].label).toBeUndefined();

    // Catalog keeps Printful's raw colour; only the display name changes
    expect(named.catalog["31"].color).toBe("Black/ White");
    expect(named.catalog["31"].display_variant_name).toBe("Logo Trucker Cap - Black / White / One size");
    expect(named.catalog["31"].display_color).toBe("Black / White");
    expect(plain.catalog["31"].display_color).toBe("Black/ White");
    expect({ ...named.catalog["31"], display_variant_name: null, display_color: null }).toEqual({
      ...plain.catalog["31"],
      display_variant_name: null,
      display_color: null,
    });

    // Products without a mapped colour are unchanged
    expect(named.products.products.filter(p => p.product_key !== "product_3")).toEqual(
      plain.products.products.filter(p => p.product_key !== "product_3")
    );
  });

  test("must map to non-empty text and only name colours Printful uses", () => {
    const { s, c } = cap();
    c.colour_names = { "Black/ White": "" };
    expect(validateConfig(c).join("\n")).toMatch(/colour_names\["Black\/ White"\]: must be a non-empty string/);
    c.colour_names = { "Blak/ White": "Black / White" };
    expect(() => buildOutputs(s, c)).toThrow(/colour_names has colours no Printful variant uses[^]*- Blak\/ White/);
  });

  test("the committed snapbacks show Black / Silver but keep their colour keys", () => {
    const snapbacks = products.products.filter(p => p.title.startsWith("Snapback Hat"));
    expect(snapbacks).toHaveLength(2);
    for (const product of snapbacks) {
      expect(Object.keys(product.variants)).toEqual(expect.arrayContaining(["Black", "Black/ Silver"]));
      expect(product.variants["Black/ Silver"].label).toBe("Black / Silver");
      expect(product.variants.Black.label).toBeUndefined();
    }
  });

  test("the committed trucker caps show Black / White but keep their colour key", () => {
    const caps = products.products.filter(p => p.title.startsWith("Trucker Cap"));
    expect(caps).toHaveLength(2);
    for (const product of caps) {
      expect(Object.keys(product.variants)).toEqual(["Black & White"]);
      expect(product.variants["Black & White"].label).toBe("Black / White");
    }
  });
});

describe("display_color", () => {
  test("every catalog entry has the colour customers see, with Printful's colour kept in color", () => {
    const { catalog } = buildFromDisk(snapshot);
    const entries = Object.entries(catalog).filter(([id]) => id !== "_generated");
    expect(entries).toHaveLength(154);
    for (const [, entry] of entries) {
      expect(typeof entry.display_color).toBe("string");
      const expected =
        entry.shippingCategory === "stickers" ? "" : (config.colour_names || {})[entry.color] || entry.color;
      expect(entry.display_color).toBe(expected);
    }
    const byName = name => entries.find(([, e]) => e.display_name === name)[1];
    expect(byName("Star Logo Trucker Cap")).toMatchObject({ color: "Black/ White", display_color: "Black / White" });
    expect(byName("Happiness Is Overrated Tee")).toMatchObject({ color: "Black", display_color: "Black" });
    expect(byName("Text Sticker")).toMatchObject({ color: "Satin", display_color: "" });
  });
});

describe("display names", () => {
  test("website products get the config's display name and keep the published title", () => {
    const { snapshot: s, config: c } = sample();
    const [tee] = buildOutputs(s, c).products.products;
    expect(tee.display_name).toBe("Logo Tee");
    expect(tee.title).toBe("Unisex Tee w/ Logo");
  });

  test("committed products.json matches the config's display names", () => {
    const byKey = {};
    for (const [id, entry] of Object.entries(config.products)) byKey[entry.product_key || `product_${id}`] = entry;
    for (const product of products.products) {
      expect(byKey[product.product_key]).toBeDefined();
      expect(product.display_name).toBe(byKey[product.product_key].display_name);
    }
    expect(products.products).toHaveLength(Object.values(config.products).filter(p => !p.hidden).length);
  });

  test("variant names: colour / size for apparel and hats, size only for stickers", () => {
    const name = (display_name, garment, color, size) => displayVariantName({ display_name, garment }, { color, size });
    expect(name("Text Sticker", "Sticker", "", "3″×3″")).toBe("Text Sticker - 3″×3″");
    expect(name("Text Sticker", "Sticker", "Satin", "2″×2″")).toBe("Text Sticker - 2″×2″");
    expect(name("Star Logo Snapback", "Snapback", "Black", "One size")).toBe("Star Logo Snapback - Black / One size");
    expect(name("Happiness Is Overrated Tee", "Tee", "Black", "XS")).toBe("Happiness Is Overrated Tee - Black / XS");
    expect(name("Logo Tee", "Tee", "", "M")).toBe("Logo Tee - M");
  });
});

describe("generated files match a fresh build (edit merch.config.json, not the outputs)", () => {
  const fresh = buildFromDisk(snapshot);

  test("store/data/products.json", () => {
    expect(products._generated).toBe(GENERATED_NOTE);
    expect(products).toEqual(fresh.products);
  });

  test("store/p share pages use the display names", () => {
    for (const product of fresh.products.products) {
      const html = fs.readFileSync(path.join(ROOT, "store", "p", product.product_key, "index.html"), "utf8");
      expect(html).toContain(`<title>${product.display_name} - Kicked Out of the Sky</title>`);
    }
  });

  // The API repo isn't checked out in CI; this runs wherever it is
  (fs.existsSync(CATALOG_PATH) ? test : test.skip)("the API's api/data/catalog.json", () => {
    const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));
    expect(catalog._generated).toBe(GENERATED_NOTE);
    expect(catalog).toEqual(fresh.catalog);
  });
});
