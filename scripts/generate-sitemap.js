#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

const SITE_URL = "https://www.kickedoutofthesky.com";
const { productList } = require("./lib/catalog-build");
const PRODUCTS_PATH = path.join(__dirname, "../store/data/products.json");
const LEGAL_DIR = path.join(__dirname, "../legal");
const SITEMAP_PATH = path.join(__dirname, "../sitemap.xml");

function generateSitemap() {
  const products = productList(JSON.parse(fs.readFileSync(PRODUCTS_PATH, "utf-8")));

  const staticPages = [
    { loc: "/", priority: "1.0" },
    { loc: "/store/", priority: "0.9" },
    { loc: "/store/order-status.html", priority: "0.3" },
    ...fs
      .readdirSync(LEGAL_DIR)
      .filter(file => file.endsWith(".html"))
      .sort()
      .map(file => ({ loc: `/legal/${file}`, priority: "0.2" })),
  ];
  const lastmod = new Date().toISOString().slice(0, 10);

  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

  for (const page of staticPages) {
    xml += "  <url>\n";
    xml += `    <loc>${SITE_URL}${page.loc}</loc>\n`;
    xml += `    <lastmod>${lastmod}</lastmod>\n`;
    xml += `    <priority>${page.priority}</priority>\n`;
    xml += "  </url>\n";
  }

  for (const product of products) {
    xml += "  <url>\n";
    xml += `    <loc>${SITE_URL}/store/product.html?key=${product.product_key}</loc>\n`;
    xml += `    <lastmod>${lastmod}</lastmod>\n`;
    xml += "    <priority>0.7</priority>\n";
    xml += "  </url>\n";
  }

  xml += "</urlset>\n";

  fs.writeFileSync(SITEMAP_PATH, xml, "utf-8");
  console.log(`✅ Sitemap generated with ${staticPages.length + products.length} URLs`);
}

generateSitemap();
