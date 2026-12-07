const fs = require("node:fs");
const path = require("node:path");
const Database = require("better-sqlite3");

const databaseDirectory = path.join(__dirname, "..", "database");
fs.mkdirSync(databaseDirectory, { recursive: true });
const db = new Database(path.join(databaseDirectory, "fieldfare.db"));
db.pragma("foreign_keys = ON");
db.pragma("journal_mode = WAL");

function initializeSchema() {
  db.exec(fs.readFileSync(path.join(databaseDirectory, "schema.sql"), "utf8"));
  const columns = db.pragma("table_info(users)").map((column) => column.name);
  if (!columns.includes("is_seeded")) {
    db.exec("ALTER TABLE users ADD COLUMN is_seeded INTEGER NOT NULL DEFAULT 0 CHECK(is_seeded IN (0,1))");
  }
}

module.exports = { db, initializeSchema };
