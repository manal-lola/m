import Database from "better-sqlite3";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const schema = fs.readFileSync(
  fileURLToPath(new URL("../../database/schema.sql", import.meta.url)),
  "utf8",
);
export function openDatabase(
  filename = process.env.DATABASE_PATH || "./moneta.db",
) {
  const db = new Database(filename);
  db.pragma("foreign_keys = ON");
  db.pragma("journal_mode = WAL");
  db.exec(schema);
  // Existing files predate optional deadlines. Leave historical values unset.
  db.transaction(() => {
    if (
      !db
        .pragma("table_info(savings_goals)")
        .some((column) => column.name === "target_date")
    ) {
      db.exec("ALTER TABLE savings_goals ADD COLUMN target_date TEXT");
    }
  }).immediate();
  return db;
}
export function seedCategories(db, userId) {
  for (const [name, kind] of [
    ["Food & drinks", "expense"],
    ["Shopping", "expense"],
    ["Transport", "expense"],
    ["Housing", "expense"],
    ["Education", "expense"],
    ["Entertainment", "expense"],
    ["Other", "expense"],
    ["Salary", "income"],
    ["Freelance", "income"],
    ["Gift", "income"],
  ])
    db.prepare(
      "INSERT OR IGNORE INTO categories (user_id,name,kind) VALUES (?,?,?)",
    ).run(userId, name, kind);
}
