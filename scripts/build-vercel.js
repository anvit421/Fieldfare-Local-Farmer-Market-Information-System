const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const output = path.join(root, "public");

fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });
for (const entry of ["index.html", "assets", "css", "js"]) {
  fs.cpSync(path.join(root, entry), path.join(output, entry), { recursive: true });
}
