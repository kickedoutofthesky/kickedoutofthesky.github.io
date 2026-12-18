const fs = require("fs");
const os = require("os");
const path = require("path");
const { versionAssets, hashFile } = require("../../scripts/version-assets");

describe("version-assets", () => {
  let dir;
  const write = (rel, content) => {
    const file = path.join(dir, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  };
  const read = rel => fs.readFileSync(path.join(dir, rel), "utf8");

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "version-assets-"));
    write("js/app.js", "console.log('app');");
    write("js/other.js", "console.log('other');");
    write("css/site.css", "body{}");
    write("navbar.html", "<nav></nav>");
    write("js/navbar-loader.js", 'fetch("/navbar.html?v=20261026130000");');
    write(
      "index.html",
      [
        '<link rel="stylesheet" href="css/site.css" />',
        '<link rel="stylesheet" href="https://cdn.example.com/lib.css" />',
        '<script src="js/app.js"></script>',
        '<script src="/js/other.js?v=20261127223000"></script>',
        '<script src="https://cdn.example.com/lib.js"></script>',
        '<script src="js/missing.js"></script>',
      ].join("\n")
    );
    write("sub/page.html", '<script src="../js/app.js"></script>');
    write("backup/old.html", '<script src="../js/app.js"></script>');
  });

  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  test("adds and replaces ?v=hash on local assets, leaves external and missing ones alone", () => {
    const { warnings } = versionAssets(dir);
    const html = read("index.html");
    expect(html).toContain(`href="css/site.css?v=${hashFile(path.join(dir, "css/site.css"))}"`);
    expect(html).toContain(`src="js/app.js?v=${hashFile(path.join(dir, "js/app.js"))}"`);
    expect(html).toContain(`src="/js/other.js?v=${hashFile(path.join(dir, "js/other.js"))}"`);
    expect(html).not.toContain("20261127223000");
    expect(html).toContain('href="https://cdn.example.com/lib.css"');
    expect(html).toContain('src="https://cdn.example.com/lib.js"');
    expect(html).toContain('src="js/missing.js"');
    expect(warnings).toEqual(["index.html: missing file js/missing.js"]);
    expect(read("sub/page.html")).toContain(`src="../js/app.js?v=${hashFile(path.join(dir, "js/app.js"))}"`);
    expect(read("backup/old.html")).toBe('<script src="../js/app.js"></script>');
  });

  test("sets the navbar fetch version from navbar.html", () => {
    versionAssets(dir);
    expect(read("js/navbar-loader.js")).toBe(`fetch("/navbar.html?v=${hashFile(path.join(dir, "navbar.html"))}");`);
  });

  test("is stable on a second run and changes the version when content changes", () => {
    versionAssets(dir);
    const snapshot = ["index.html", "sub/page.html", "js/navbar-loader.js"].map(read);
    const second = versionAssets(dir);
    expect(second.changedFiles).toEqual([]);
    expect(["index.html", "sub/page.html", "js/navbar-loader.js"].map(read)).toEqual(snapshot);

    write("js/app.js", "console.log('changed');");
    versionAssets(dir);
    expect(read("index.html")).toContain(`js/app.js?v=${hashFile(path.join(dir, "js/app.js"))}`);
    expect(read("index.html")).not.toBe(snapshot[0]);
  });
});
