#!/usr/bin/env node
/**
 * Cache busting for GitHub Pages (which serves assets with max-age=600).
 * Sets ?v=<first 10 chars of the MD5 of the file> on every local <script src> and
 * <link rel="stylesheet" href> in the repo's HTML, and on the navbar fetch in js/navbar-loader.js.
 * Output is stable: running it again without content changes writes nothing.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const SKIP_DIRS = new Set(["node_modules", "backup", "coverage", "cypress"]);
const NAVBAR_LOADER = path.join("js", "navbar-loader.js");
const NAVBAR_FILE = "navbar.html";
const MAX_PASSES = 5;

function hashFile(file) {
  return crypto.createHash("md5").update(fs.readFileSync(file)).digest("hex").slice(0, 10);
}

function findHtmlFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name) || entry.name.startsWith(".")) continue;
      findHtmlFiles(path.join(dir, entry.name), out);
    } else if (entry.isFile() && entry.name.endsWith(".html")) {
      out.push(path.join(dir, entry.name));
    }
  }
  return out;
}

// Returns the URL with its v param set to `hash`, or null when it isn't a local .js/.css reference.
function resolveLocal(url, htmlFile, rootDir) {
  if (/^([a-z][a-z0-9+.-]*:|\/\/)/i.test(url)) return null;
  const hashIndex = url.indexOf("#");
  const beforeHash = hashIndex === -1 ? url : url.slice(0, hashIndex);
  const fragment = hashIndex === -1 ? "" : url.slice(hashIndex);
  const queryIndex = beforeHash.indexOf("?");
  const pathPart = queryIndex === -1 ? beforeHash : beforeHash.slice(0, queryIndex);
  const query = queryIndex === -1 ? "" : beforeHash.slice(queryIndex + 1);
  if (!/\.(js|css)$/i.test(pathPart)) return null;
  const file = pathPart.startsWith("/") ? path.join(rootDir, pathPart) : path.resolve(path.dirname(htmlFile), pathPart);
  return { pathPart, query, fragment, file };
}

function withVersion({ pathPart, query, fragment }, hash) {
  const params = query ? query.split("&").filter(p => p && p.split("=")[0] !== "v") : [];
  params.push("v=" + hash);
  return pathPart + "?" + params.join("&") + fragment;
}

function versionHtml(htmlFile, rootDir, warnings) {
  const original = fs.readFileSync(htmlFile, "utf8");
  let tagsUpdated = 0;

  const updateTag = (tag, attr) => {
    const attrRe = new RegExp("(\\s" + attr + "\\s*=\\s*)([\"'])([^\"']*)\\2", "i");
    const match = tag.match(attrRe);
    if (!match) return tag;
    const ref = resolveLocal(match[3], htmlFile, rootDir);
    if (!ref) return tag;
    if (!fs.existsSync(ref.file)) {
      warnings.push(`${path.relative(rootDir, htmlFile)}: missing file ${match[3]}`);
      return tag;
    }
    const next = withVersion(ref, hashFile(ref.file));
    if (next === match[3]) return tag;
    tagsUpdated++;
    return tag.replace(attrRe, (m, pre, quote) => pre + quote + next + quote);
  };

  const updated = original
    .replace(/<script\b[^>]*>/gi, tag => updateTag(tag, "src"))
    .replace(/<link\b[^>]*>/gi, tag => (/\brel\s*=\s*["']?stylesheet\b/i.test(tag) ? updateTag(tag, "href") : tag));

  if (updated === original) return { changed: false, tagsUpdated: 0 };
  fs.writeFileSync(htmlFile, updated);
  return { changed: true, tagsUpdated };
}

function versionNavbarFetch(rootDir) {
  const loader = path.join(rootDir, NAVBAR_LOADER);
  const navbar = path.join(rootDir, NAVBAR_FILE);
  if (!fs.existsSync(loader) || !fs.existsSync(navbar)) return false;
  const original = fs.readFileSync(loader, "utf8");
  const hash = hashFile(navbar);
  const updated = original.replace(
    /(["'`]\/navbar\.html)(?:\?v=[^"'`]*)?(["'`])/g,
    (m, start, end) => `${start}?v=${hash}${end}`
  );
  if (updated === original) return false;
  fs.writeFileSync(loader, updated);
  return true;
}

/**
 * Versions all local assets under rootDir. Repeats until stable because the navbar loader's hash
 * depends on navbar.html, which can itself contain versioned tags.
 */
function versionAssets(rootDir) {
  const changedFiles = new Set();
  const warnings = [];
  let tagsUpdated = 0;

  for (let pass = 0; pass < MAX_PASSES; pass++) {
    let changedThisPass = false;

    if (versionNavbarFetch(rootDir)) {
      changedFiles.add(NAVBAR_LOADER);
      changedThisPass = true;
    }
    // Warnings are collected on the last pass only, so they aren't duplicated.
    const passWarnings = [];
    for (const htmlFile of findHtmlFiles(rootDir)) {
      const result = versionHtml(htmlFile, rootDir, passWarnings);
      if (result.changed) {
        changedFiles.add(path.relative(rootDir, htmlFile));
        tagsUpdated += result.tagsUpdated;
        changedThisPass = true;
      }
    }
    warnings.length = 0;
    warnings.push(...passWarnings);
    if (!changedThisPass) break;
  }

  return { changedFiles: [...changedFiles].sort(), tagsUpdated, warnings };
}

function main() {
  const rootDir = path.resolve(__dirname, "..");
  const { changedFiles, tagsUpdated, warnings } = versionAssets(rootDir);
  warnings.forEach(w => console.warn("Warning: " + w));
  console.log(`version-assets: ${changedFiles.length} file(s) changed, ${tagsUpdated} tag(s) updated`);
  changedFiles.forEach(f => console.log("  " + f));
}

if (require.main === module) main();

module.exports = { versionAssets, hashFile };
