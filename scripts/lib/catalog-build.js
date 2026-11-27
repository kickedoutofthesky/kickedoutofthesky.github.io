/**
 * Pure catalog build: Printful snapshot + store/data/merch.config.json -> website products.json and
 * the API's catalog.json. No network or file writes here, so tests can rebuild the outputs offline.
 */

const GENERATED_NOTE = "by npm run build-catalog — edit merch.config.json instead";

const GARMENT_WORDS = ["Tee", "Long Sleeve", "Hoodie", "Crewneck", "Snapback", "Trucker Cap", "Sticker"];
const CATEGORIES = ["tees", "long-sleeve", "sweatshirts", "hoodies", "hats", "stickers"];
const SHIPPING_CATEGORIES = ["apparel", "hats", "stickers"];
const PRODUCT_FIELDS = [
  "display_name",
  "title",
  "product_key",
  "garment",
  "garment_details",
  "category",
  "sort",
  "hidden",
  "size_guide",
  "shipping_category",
  "extra_images",
  "price_override",
];
const REQUIRED_FIELDS = [
  "display_name",
  "garment",
  "garment_details",
  "category",
  "sort",
  "hidden",
  "size_guide",
  "shipping_category",
];
const KNOWN_SIZES = /^(XS|S|M|L|XL|2XL|3XL|4XL|5XL|One Size)$/;

// Same rule the Printful fetch has always used to pick the variant preview image
function getImageIndex(productTitle) {
  if (productTitle.includes("Long Sleeve")) {
    if (productTitle.includes("Star")) return 3;
    return 2;
  }
  if (productTitle.includes("Hoodie")) return 2;
  if (productTitle.includes("Hat") || productTitle.includes("Cap")) return 1;
  if (productTitle.includes("Sticker")) return 1;
  if (productTitle.includes("Tee")) return 2;
  return 0;
}

/**
 * Local mockup files: "{Product Title with / removed} - {Front|Sleeve|Back} - {Color}.jpg".
 * Returns { "Title|Color": [{ placement, path }] } with Front first.
 */
function buildLocalMockupMap(fileNames) {
  const mockupMap = {};
  for (const file of fileNames) {
    const match = file.match(/^(.+?) - (Front|Sleeve|Back) - (.+)\.jpg$/i);
    if (!match) continue;
    const [, productName, placement, color] = match;
    const key = `${productName}|${color}`;
    if (!mockupMap[key]) mockupMap[key] = [];
    const entry = { placement: placement.toLowerCase(), path: `assets/images/${file}` };
    if (placement.toLowerCase() === "front") mockupMap[key].unshift(entry);
    else mockupMap[key].push(entry);
  }
  return mockupMap;
}

/** Returns a list of problems (empty when the config is valid). */
function validateConfig(config, { sizeGuides = null, imageExists = null } = {}) {
  const errors = [];
  if (!config || typeof config !== "object") return ["merch.config.json must be a JSON object"];
  const garments = config.garments;
  if (!garments || typeof garments !== "object") errors.push('missing "garments" map');
  const products = config.products;
  if (!products || typeof products !== "object" || Array.isArray(products)) {
    errors.push('missing "products" map keyed by Printful sync product ID');
    return errors;
  }
  const colourNames = config.colour_names;
  if (colourNames !== undefined) {
    if (!colourNames || typeof colourNames !== "object" || Array.isArray(colourNames)) {
      errors.push('"colour_names" must map a Printful colour to the name customers see');
    } else {
      for (const [raw, shown] of Object.entries(colourNames)) {
        if (typeof shown !== "string" || !shown.trim())
          errors.push(`colour_names["${raw}"]: must be a non-empty string`);
      }
    }
  }
  const ignored = config.ignored || {};
  if (typeof ignored !== "object" || Array.isArray(ignored))
    errors.push('"ignored" must map Printful product IDs to a reason');
  for (const [id, reason] of Object.entries(ignored)) {
    if (!/^\d+$/.test(id)) errors.push(`ignored["${id}"]: key must be a Printful sync product ID`);
    if (typeof reason !== "string" || !reason.trim()) errors.push(`ignored["${id}"]: give a reason`);
    if (id in products) errors.push(`ignored["${id}"]: also listed in products`);
  }
  const sorts = new Map();
  const keys = new Map();
  for (const [id, p] of Object.entries(products)) {
    const where = `products["${id}"]`;
    if (!/^\d+$/.test(id)) errors.push(`${where}: key must be a Printful sync product ID (digits only)`);
    if (!p || typeof p !== "object" || Array.isArray(p)) {
      errors.push(`${where}: must be an object`);
      continue;
    }
    for (const key of Object.keys(p)) {
      if (!PRODUCT_FIELDS.includes(key)) errors.push(`${where}: unknown field "${key}"`);
    }
    for (const key of REQUIRED_FIELDS) {
      if (!(key in p)) errors.push(`${where}: missing "${key}"`);
    }
    if ("display_name" in p) {
      if (typeof p.display_name !== "string" || !p.display_name.trim()) {
        errors.push(`${where}: display_name must be a non-empty string`);
      } else {
        if (/\bUnisex\b|\bw\//.test(p.display_name)) {
          errors.push(`${where}: display_name "${p.display_name}" must not contain "Unisex" or "w/"`);
        }
        if (typeof p.garment === "string" && !p.display_name.endsWith(` ${p.garment}`)) {
          errors.push(`${where}: display_name "${p.display_name}" must end with its garment "${p.garment}"`);
        }
      }
    }
    if ("garment" in p && !GARMENT_WORDS.includes(p.garment)) {
      errors.push(`${where}: garment must be one of ${GARMENT_WORDS.join(", ")}`);
    }
    if ("garment_details" in p && garments && !(p.garment_details in garments)) {
      errors.push(`${where}: garment_details "${p.garment_details}" is not in the garments map`);
    }
    if ("category" in p && !CATEGORIES.includes(p.category)) {
      errors.push(`${where}: category must be one of ${CATEGORIES.join(", ")}`);
    }
    if ("shipping_category" in p && !SHIPPING_CATEGORIES.includes(p.shipping_category)) {
      errors.push(`${where}: shipping_category must be one of ${SHIPPING_CATEGORIES.join(", ")}`);
    }
    if ("sort" in p) {
      if (!Number.isInteger(p.sort)) errors.push(`${where}: sort must be an integer`);
      else if (sorts.has(p.sort)) {
        errors.push(`${where}: sort ${p.sort} is also used by products["${sorts.get(p.sort)}"]`);
      } else sorts.set(p.sort, id);
    }
    if ("title" in p && (typeof p.title !== "string" || !p.title.trim())) {
      errors.push(`${where}: title must be a non-empty string`);
    }
    const productKey = "product_key" in p ? p.product_key : `product_${id}`;
    if ("product_key" in p && (typeof p.product_key !== "string" || !/^product_\d+$/.test(p.product_key))) {
      errors.push(`${where}: product_key must look like "product_<digits>"`);
    } else if (keys.has(productKey)) {
      errors.push(`${where}: product_key ${productKey} is also used by products["${keys.get(productKey)}"]`);
    } else keys.set(productKey, id);
    if ("hidden" in p && typeof p.hidden !== "boolean") errors.push(`${where}: hidden must be true or false`);
    if ("size_guide" in p && p.size_guide !== null) {
      if (typeof p.size_guide !== "string") errors.push(`${where}: size_guide must be a string or null`);
      else if (sizeGuides && !sizeGuides.includes(p.size_guide)) {
        errors.push(`${where}: size_guide "${p.size_guide}" has no size table (known: ${sizeGuides.join(", ")})`);
      }
    }
    if ("extra_images" in p) {
      if (!Array.isArray(p.extra_images) || p.extra_images.some(i => typeof i !== "string")) {
        errors.push(`${where}: extra_images must be a list of image paths`);
      } else {
        for (const img of p.extra_images) {
          if (!img.startsWith("assets/images/")) {
            errors.push(`${where}: extra image "${img}" must start with assets/images/`);
          } else if (imageExists && !imageExists(img)) {
            errors.push(`${where}: extra image "${img}" does not exist`);
          }
        }
      }
    }
    if ("price_override" in p) {
      const o = p.price_override;
      const isCents = v => Number.isInteger(v) && v > 0;
      const isMap =
        o && typeof o === "object" && !Array.isArray(o) && Object.keys(o).length > 0 && Object.values(o).every(isCents);
      if (!isCents(o) && !isMap) {
        errors.push(`${where}: price_override must be cents (e.g. 3000) or { "<size>": cents }`);
      }
    }
  }
  return errors;
}

// How the site has always parsed Printful variant names into colour + size
function parseColorSize(productName, variant) {
  const parts = variant.name.split(" / ");
  if (productName.includes("Sticker")) {
    const size = (parts[1] || "One Size").replace(/″×″/g, "x").replace(/″/g, "").replace(/×/g, "x");
    return { color: "Satin", size };
  }
  if (productName.includes("Trucker Cap")) return { color: "Black & White", size: parts[1] || "One Size" };
  if (parts.length === 2 && KNOWN_SIZES.test(parts[1])) return { color: "Black", size: parts[1] };
  return { color: parts[1] || "Default", size: parts[2] || "One Size" };
}

function overridePrice(entry, size, cents) {
  const o = entry.price_override;
  if (o === undefined) return cents;
  if (Number.isInteger(o)) return o;
  return o[size] !== undefined ? o[size] : cents;
}

/** The colour customers see: the colour_names label, else Printful's colour; none for stickers. */
function displayColor(entry, variant, colourNames = {}) {
  if (entry.garment === "Sticker") return "";
  const raw = variant.color || "";
  return (colourNames[raw] || raw).trim();
}

/** "Happiness Is Overrated Tee - Black / XS"; stickers and colourless variants: "Text Sticker - 3″×3″". */
function displayVariantName(entry, variant, colourNames = {}) {
  const color = displayColor(entry, variant, colourNames);
  const size = (variant.size || "").trim();
  if (!color) return `${entry.display_name} - ${size}`;
  return `${entry.display_name} - ${color} / ${size}`;
}

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, "_");
}

/** Products Printful has that the config neither lists (with a display_name) nor ignores. */
function findUnconfigured(snapshot, config) {
  const ignored = config.ignored || {};
  return snapshot.products
    .filter(p => {
      if (String(p.id) in ignored) return false;
      const entry = (config.products || {})[String(p.id)];
      return !entry || typeof entry.display_name !== "string" || !entry.display_name.trim();
    })
    .map(p => `${p.id} "${p.name}"`);
}

/**
 * snapshot: { products: [{ id, name, thumbnail_url, sync_variants: [{ id, variant_id, name, color, size,
 * retail_price, files: [preview_url, ...] }] }] } in Printful's order.
 * Returns { products: <products.json>, catalog: <catalog.json> }; throws on any config problem.
 */
function buildOutputs(snapshot, config, { mockupFiles = [], sizeGuides = null, imageExists = null } = {}) {
  const missing = findUnconfigured(snapshot, config);
  if (missing.length) {
    throw new Error(
      `Printful has products with no merch.config.json entry or display_name. Add them to "products" (or to "ignored" with a reason) before building:\n  - ${missing.join("\n  - ")}`
    );
  }
  const errors = validateConfig(config, { sizeGuides, imageExists });
  if (errors.length) throw new Error(`merch.config.json is invalid:\n  - ${errors.join("\n  - ")}`);
  const printfulIds = new Set(snapshot.products.map(p => String(p.id)));
  const stale = [...Object.keys(config.products), ...Object.keys(config.ignored || {})].filter(
    id => !printfulIds.has(id)
  );
  if (stale.length) {
    throw new Error(
      `merch.config.json has products Printful doesn't (remove them or fix the ID):\n  - ${stale.join("\n  - ")}`
    );
  }

  const colourNames = config.colour_names || {};
  const printfulColours = new Set(snapshot.products.flatMap(p => p.sync_variants.map(v => v.color || "")));
  const unknownColours = Object.keys(colourNames).filter(c => !printfulColours.has(c));
  if (unknownColours.length) {
    throw new Error(`colour_names has colours no Printful variant uses:\n  - ${unknownColours.join("\n  - ")}`);
  }

  const mockupMap = buildLocalMockupMap(mockupFiles);
  const websiteProducts = [];
  const catalogEntries = [];

  for (const printfulProduct of snapshot.products) {
    if (String(printfulProduct.id) in (config.ignored || {})) continue;
    const entry = config.products[String(printfulProduct.id)];
    if (entry.hidden) continue;
    // "title" keeps the name the site and Stripe orders already use (e.g. without Printful's " - DTG")
    const product = { ...printfulProduct, name: entry.title || printfulProduct.name };

    const imageIndex = getImageIndex(product.name);
    const variantsByColor = {};
    const labels = {};
    let firstPrice = null;
    let variantPreviewImage = null;
    for (const variant of product.sync_variants) {
      const { color, size } = parseColorSize(product.name, variant);
      if (!variantsByColor[color]) variantsByColor[color] = { image: null, sizes: {} };
      if (colourNames[variant.color] && !labels[color]) labels[color] = colourNames[variant.color];
      const retail = variant.retail_price ? Math.round(parseFloat(variant.retail_price) * 100) : null;
      const cents = retail === null ? null : overridePrice(entry, size, retail);
      variantsByColor[color].sizes[size] = { variant_id: variant.id, price_cents: cents };
      if (firstPrice === null && cents !== null) firstPrice = cents;
      const files = variant.files || [];
      if (!variantsByColor[color].image && files.length > imageIndex) variantsByColor[color].image = files[imageIndex];
      if (!variantPreviewImage && files.length > imageIndex) variantPreviewImage = files[imageIndex];
    }

    const mockupTitle = product.name.replace(/\//g, "");
    for (const [color, colorData] of Object.entries(variantsByColor)) {
      const local = mockupMap[`${mockupTitle}|${color.replace(/\//g, "")}`];
      if (local && local.length) {
        colorData.mockups = local.map(m => m.path);
        const front = local.find(m => m.placement === "front");
        if (front) colorData.image = front.path;
      }
      if (entry.extra_images && entry.extra_images.length) {
        colorData.mockups = [...(colorData.mockups || [colorData.image].filter(Boolean)), ...entry.extra_images];
      }
    }

    // The colour key stays as is (image files, saved carts and ?color= links match on it); "label" is
    // what customers see when colour_names renames a Printful colour
    for (const [color, label] of Object.entries(labels)) variantsByColor[color].label = label;

    const firstColor = variantsByColor[Object.keys(variantsByColor)[0]];
    let mainImage;
    if (firstColor && firstColor.mockups && firstColor.mockups.length) mainImage = firstColor.mockups[0];
    else if (product.name.includes("Trucker Cap")) {
      mainImage = variantPreviewImage || product.thumbnail_url || "/store/assets/images/placeholder.png";
    } else mainImage = product.thumbnail_url || variantPreviewImage || "/store/assets/images/placeholder.png";

    websiteProducts.push({
      sort: entry.sort,
      product: {
        product_key: entry.product_key || `product_${product.id}`,
        title: product.name,
        image: mainImage,
        display_price: firstPrice !== null ? `$${(firstPrice / 100).toFixed(2)}` : "Contact for Price",
        variants: variantsByColor,
        garment: config.garments[entry.garment_details],
        display_name: entry.display_name,
      },
    });

    // API catalog: keyed by sync variant ID, Printful's raw colour/size; same product order as the website
    for (const variant of product.sync_variants) {
      const { color, size } = parseColorSize(product.name, variant);
      catalogEntries.push({
        sort: entry.sort,
        id: String(variant.id),
        value: {
          catalog_variant_id: variant.variant_id,
          image_path: variantsByColor[color].image || mainImage,
          product_id: product.id,
          product_name: product.name,
          product_slug: slugify(product.name),
          color: variant.color || "",
          display_color: displayColor(entry, variant, colourNames),
          size: variant.size || "",
          // int(float * 100), as the API's fetch_catalog.py has always computed it
          price_cents: overridePrice(entry, size, Math.trunc(parseFloat(variant.retail_price || "0") * 100)),
          shippingCategory: entry.shipping_category,
          display_name: entry.display_name,
          display_variant_name: displayVariantName(entry, variant, colourNames),
        },
      });
    }
  }

  websiteProducts.sort((a, b) => a.sort - b.sort);
  const catalog = { _generated: GENERATED_NOTE };
  // Stable sort keeps each product's variants in Printful's order
  for (const e of catalogEntries.sort((a, b) => a.sort - b.sort)) catalog[e.id] = e.value;
  return {
    products: { _generated: GENERATED_NOTE, products: websiteProducts.map(p => p.product) },
    catalog,
  };
}

// catalog.json is stored as 2-space JSON (UTF-8, e.g. "2″×2″") with no trailing newline
function catalogJson(value) {
  return JSON.stringify(value, null, 2);
}

/** The product list from products.json, whichever shape (wrapped, or the old bare array). */
function productList(data) {
  return Array.isArray(data) ? data : (data && data.products) || [];
}

module.exports = {
  GENERATED_NOTE,
  GARMENT_WORDS,
  CATEGORIES,
  SHIPPING_CATEGORIES,
  getImageIndex,
  buildLocalMockupMap,
  validateConfig,
  findUnconfigured,
  parseColorSize,
  displayColor,
  displayVariantName,
  buildOutputs,
  catalogJson,
  productList,
};
