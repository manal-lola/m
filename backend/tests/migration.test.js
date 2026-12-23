import Database from "better-sqlite3";
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDatabase } from "../src/db.js";

test("reopening legacy goal data twice preserves amounts and IDs", () => {
  const dir = mkdtempSync(join(tmpdir(), "moneta-"));
  const file = join(dir, "test.db");
  let db = openDatabase(file);
  try {
    db.exec("ALTER TABLE savings_goals DROP COLUMN target_date");
    db.exec(
      "INSERT INTO users(name,email,password_hash) VALUES ('Test','fixture@example.test','unused')",
    );
    db.exec(
      "INSERT INTO savings_goals(id,user_id,name,target_cents,saved_cents) VALUES (9,1,'Books',5100,125)",
    );
    for (let i = 0; i < 2; i++) {
      db.close();
      db = openDatabase(file);
      assert.deepEqual(
        db
          .prepare(
            "SELECT id,user_id,name,target_cents,saved_cents,target_date FROM savings_goals",
          )
          .get(),
        {
          id: 9,
          user_id: 1,
          name: "Books",
          target_cents: 5100,
          saved_cents: 125,
          target_date: null,
        },
      );
    }
    const folders = readdirSync(dir).filter((name) =>
      name.startsWith(".moneta-before-deadlines-"),
    );
    assert.equal(folders.length, 1);
    const snapshot = new Database(join(dir, folders[0], "snapshot.db"), {
      readonly: true,
    });
    try {
      assert.equal(
        snapshot
          .prepare("SELECT saved_cents FROM savings_goals WHERE id=9")
          .get().saved_cents,
        125,
      );
      assert.ok(
        !snapshot
          .pragma("table_info(savings_goals)")
          .some((c) => c.name === "target_date"),
      );
    } finally {
      snapshot.close();
    }
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
