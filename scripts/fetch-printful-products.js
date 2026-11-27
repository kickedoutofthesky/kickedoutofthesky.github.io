#!/usr/bin/env node
/**
 * npm run build-catalog
 *
 * Builds the merch catalog from Printful (read-only) + store/data/merch.config.json:
 *   - store/data/printful-snapshot.json  what Printful returned (lets tests rebuild offline)
 *   - store/data/products.json           the website's catalog
 *   - <api repo>/api/data/catalog.json   the store API's catalog, keyed by sync variant ID
 *   - store/p/* share pages               via scripts/generate-og-pages.js
 *
 * Flags:
 *   --offline          use the saved printful-snapshot.json instead of calling Printful
 *   --api-repo <path>  API repo to write api/data/catalog.json into (or set API_REPO_PATH)
 *   --no-api           skip catalog.json
 *
 * Printful is only ever read: every request is a GET.
 */

require("dotenv").config();
const fs = require("fs");
const path = require("path");
const https = require("https");
const { execFileSync } = require("child_process");
const { buildOutputs, catalogJson, getImageIndex, buildLocalMockupMap } = require("./lib/catalog-build");

const ROOT = path.join(__dirname, "..");
const DATA_DIR = path.join(ROOT, "store", "data");
const IMAGES_DIR = path.join(ROOT, "store", "assets", "images");
const CONFIG_PATH = path.join(DATA_DIR, "merch.config.json");
const SNAPSHOT_PATH = path.join(DATA_DIR, "printful-snapshot.json");
const PRODUCTS_PATH = path.join(DATA_DIR, "products.json");
const PRODUCT_JS_PATH = path.join(ROOT, "store", "js", "product.js");
const API_BASE = "https://api.printful.com";

function parseArgs(argv) {
  const args = { offline: false, apiRepo: process.env.API_REPO_PATH || null, api: true };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--offline") args.offline = true;
    else if (argv[i] === "--no-api") args.api = false;
    else if (argv[i] === "--api-repo") args.apiRepo = argv[++i];
    else if (argv[i].startsWith("--api-repo=")) args.apiRepo = argv[i].slice("--api-repo=".length);
    else throw new Error(`Unknown option ${argv[i]}`);
  }
  return args;
}

// GET only: this script must never create, change or delete anything in Printful
function printfulGet(endpoint, apiKey) {
  return new Promise((resolve, reject) => {
    const request = https.request(
      `${API_BASE}${endpoint}`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${apiKey}`, "User-Agent": "kickedoutofthesky-build-catalog" },
      },
      res => {
        let data = "";
        res.on("data", chunk => (data += chunk));
        res.on("end", () => {
          if (res.statusCode !== 200) return reject(new Error(`Printful GET ${endpoint}: HTTP ${res.statusCode}`));
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(new Error(`Printful GET ${endpoint}: bad JSON (${e.message})`));
          }
        });
      }
    );
    request.on("error", reject);
    request.end();
  });
}

/** Read the store's products from Printful, keeping only the fields the build uses. */
async function fetchSnapshot(apiKey) {
  const list = await printfulGet("/store/products?limit=100", apiKey);
  if (!Array.isArray(list.result)) throw new Error("Printful /store/products returned no product list");
  if (list.paging && list.paging.total > list.result.length) {
    throw new Error(`Printful has ${list.paging.total} products but returned ${list.result.length}; add paging`);
  }
  const products = [];
  for (const item of list.result) {
    const detail = await printfulGet(`/store/products/${item.id}`, apiKey);
    const variants = (detail.result && detail.result.sync_variants) || [];
    products.push({
      id: item.id,
      name: item.name,
      thumbnail_url: item.thumbnail_url || null,
      sync_variants: variants.map(v => ({
        id: v.id,
        variant_id: v.variant_id,
        name: v.name,
        color: v.color || "",
        size: v.size || "",
        retail_price: v.retail_price || null,
        files: (v.files || []).map(f => f.preview_url),
      })),
    });
    console.log(`  📦 ${item.name} (${variants.length} variants)`);
  }
  return { products };
}

/** Size-guide tables the product page has (the keys of GARMENT_SIZE_GUIDES in store/js/product.js). */
function readSizeGuideNames() {
  const src = fs.readFileSync(PRODUCT_JS_PATH, "utf8");
  const block = src.slice(src.indexOf("const GARMENT_SIZE_GUIDES = {"));
  const end = block.indexOf("\n};");
  return [...block.slice(0, end).matchAll(/^ {2}"([^"]+)": \{/gm)].map(m => m[1]);
}

function readMockupFiles() {
  return fs.existsSync(IMAGES_DIR) ? fs.readdirSync(IMAGES_DIR) : [];
}

function buildFromDisk(snapshot) {
  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
  return buildOutputs(snapshot, config, {
    mockupFiles: readMockupFiles(),
    sizeGuides: readSizeGuideNames(),
    imageExists: img => fs.existsSync(path.join(ROOT, "store", img)),
  });
}

// Same formatting lint-staged/prettier gives JSON files (objects stay expanded, short arrays on one line,
// non-ASCII as \u escapes like the existing files), so a rebuild doesn't reformat anything
async function formatJson(value) {
  // Loaded here, not at the top: Jest 26 can't load prettier 3, and the tests never format
  const prettier = require("prettier");
  const options = (await prettier.resolveConfig(PRODUCTS_PATH)) || {};
  const json = JSON.stringify(value, null, 2).replace(
    /[\u007f-\uffff]/g,
    c => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`
  );
  return prettier.format(json, { ...options, parser: "json" });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  let snapshot;
  if (args.offline) {
    snapshot = JSON.parse(fs.readFileSync(SNAPSHOT_PATH, "utf8"));
    console.log(`📄 Using saved Printful snapshot (${snapshot.products.length} products)`);
  } else {
    const apiKey = process.env.PRINTFUL_API_KEY;
    if (!apiKey) throw new Error("PRINTFUL_API_KEY not found in .env (or use --offline)");
    console.log("📦 Reading products from Printful (read-only)...");
    snapshot = await fetchSnapshot(apiKey);
  }

  // Throws with a list of anything Printful has that merch.config.json doesn't name
  const { products, catalog } = buildFromDisk(snapshot);

  let catalogPath = null;
  if (args.api) {
    if (!args.apiRepo) throw new Error("Pass --api-repo <path> or set API_REPO_PATH (or use --no-api)");
    catalogPath = path.join(path.resolve(args.apiRepo), "api", "data", "catalog.json");
    if (!fs.existsSync(path.dirname(catalogPath))) throw new Error(`No api/data folder in ${args.apiRepo}`);
  }

  if (!args.offline) fs.writeFileSync(SNAPSHOT_PATH, await formatJson(snapshot));
  fs.writeFileSync(PRODUCTS_PATH, await formatJson(products));
  console.log(`💾 ${path.relative(ROOT, PRODUCTS_PATH)}: ${products.products.length} products`);
  if (catalogPath) {
    fs.writeFileSync(catalogPath, catalogJson(catalog));
    console.log(`💾 ${catalogPath}: ${Object.keys(catalog).length - 1} variants`);
  }

  execFileSync(process.execPath, [path.join(__dirname, "generate-og-pages.js")], { stdio: "inherit" });
  execFileSync(path.join(ROOT, "node_modules", ".bin", "prettier"), ["--write", "store/p/**/*.html"], {
    cwd: ROOT,
    stdio: "ignore",
  });
}

if (require.main === module) {
  main().catch(error => {
    console.error(`\n❌ build-catalog failed:\n${error.message}`);
    process.exit(1);
  });
}

module.exports = { getImageIndex, buildLocalMockupMap, readSizeGuideNames, buildFromDisk, parseArgs, fetchSnapshot };
