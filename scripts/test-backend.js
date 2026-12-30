/**
 * Puts the in-browser test backend where the web build can serve it (public/test-backend),
 * or removes it. See test-backend/server.js.
 */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const target = path.join(root, "public", "test-backend");
const read = (...parts) => fs.readFileSync(path.join(root, ...parts), "utf8");

/** The migrations after the snapshot in supabase/schema.sql, applied in order on top of it. */
const SNAPSHOT_DATE = "20260906";

function setupSql() {
  // The snapshot has a stray "Z" after the first table.
  const schema = read("supabase", "schema.sql").replace(/^\);Z$/m, ");");
  const migrations = fs
    .readdirSync(path.join(root, "supabase", "migrations"))
    .filter((name) => name.endsWith(".sql") && name > SNAPSHOT_DATE)
    .sort()
    .map((name) => read("supabase", "migrations", name));
  return [read("test-backend", "stubs.sql"), schema, ...migrations].join("\n");
}

function add() {
  remove();
  const sql = setupSql();
  const dist = path.join(root, "node_modules", "@electric-sql", "pglite", "dist");
  const files = fs
    .readdirSync(dist)
    .filter((name) => /^(index|initdb|chunk-.*)\.js$/.test(name) || /^(pglite|initdb)\.(wasm|data)$/.test(name));
  fs.mkdirSync(path.join(target, "pglite", "fs"), { recursive: true });
  for (const name of files) fs.copyFileSync(path.join(dist, name), path.join(target, "pglite", name));
  for (const name of ["server.js", "seed.js"]) fs.copyFileSync(path.join(root, "test-backend", name), path.join(target, name));
  fs.writeFileSync(path.join(target, "setup.sql"), sql);
  // A new schema or new sample data starts a fresh database in the visitor's browser.
  const version = crypto.createHash("sha256").update(sql).update(read("test-backend", "seed.js")).digest("hex");
  fs.writeFileSync(path.join(target, "version.txt"), version.slice(0, 12));
}

function remove() {
  fs.rmSync(target, { recursive: true, force: true });
}

module.exports = { add, remove, setupSql };

if (require.main === module) {
  if (process.argv[2] === "remove") remove();
  else add();
}
