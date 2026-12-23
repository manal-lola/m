import Database from "better-sqlite3";
import { dirname, join } from "node:path";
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
  try {
    const fields = db.pragma("table_info(savings_goals)");
    if (
      !db.memory &&
      fields.length &&
      !fields.some((field) => field.name === "target_date")
    ) {
      // VACUUM INTO includes committed WAL data and never overwrites an existing file.
      const folder = fs.mkdtempSync(
        join(dirname(filename), ".moneta-before-deadlines-"),
      );
      const destination = join(folder, "snapshot.db");
      db.prepare("VACUUM INTO ?").run(destination);
      const snapshot = new Database(destination, {
        readonly: true,
        fileMustExist: true,
      });
      try {
        if (snapshot.pragma("integrity_check", { simple: true }) !== "ok")
          throw new Error("Pre-migration snapshot failed integrity check");
      } finally {
        snapshot.close();
      }
      console.info("Verified pre-migration SQLite snapshot");
    }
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
  } catch (error) {
    db.close();
    throw error;
  }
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
