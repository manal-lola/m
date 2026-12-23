import bcrypt from "bcryptjs";
import { rateLimit } from "express-rate-limit";
import { seedCategories } from "../db.js";
import { randomUUID } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { z } from "zod";
import { safe } from "../middleware/http.js";
import { credentials } from "../schemas.js";
import { validPassword } from "../validation.js";
export function authRoutes(app, { db, auth, sign }) {
  const publicUser = (u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
  });
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 40,
    message: { error: "Too many authentication attempts. Try again later." },
    standardHeaders: "draft-7",
    legacyHeaders: false,
  });
  app.post(
    "/api/auth/register",
    limiter,
    safe((req, res) => {
      const data = credentials
        .extend({ name: z.string().trim().min(2).max(50) })
        .parse(req.body);
      if (db.prepare("SELECT 1 FROM users WHERE email=?").get(data.email))
        return res.status(409).json({ error: "Email is already registered" });
      const hash = bcrypt.hashSync(data.password, 12);
      const result = db
        .prepare("INSERT INTO users(name,email,password_hash) VALUES (?,?,?)")
        .run(data.name, data.email, hash);
      seedCategories(db, result.lastInsertRowid);
      const user = db
        .prepare("SELECT id,name,email,role FROM users WHERE id=?")
        .get(result.lastInsertRowid);
      db.prepare("INSERT INTO sessions_audit(user_id,action) VALUES (?,?)").run(
        user.id,
        "register",
      );
      res
        .status(201)
        .json({ user: publicUser(user), token: sign(user, data.remember) });
    }),
  );
  app.post(
    "/api/auth/login",
    limiter,
    safe((req, res) => {
      const data = credentials.parse(req.body);
      const user = db
        .prepare("SELECT * FROM users WHERE email=?")
        .get(data.email);
      if (
        !user ||
        !bcrypt.compareSync(data.password, user.password_hash) ||
        !user.active
      )
        return res.status(401).json({ error: "Invalid email or password" });
      db.prepare("INSERT INTO sessions_audit(user_id,action) VALUES (?,?)").run(
        user.id,
        "login",
      );
      res.json({ user: publicUser(user), token: sign(user, data.remember) });
    }),
  );
  app.get("/api/auth/google/config", limiter, (_req, res) => {
    res.set("Cache-Control", "no-store");
    const clientId = process.env.GOOGLE_CLIENT_ID || "";
    if (!clientId) return res.json({ clientId: "" });
    const nonce = randomUUID();
    const now = Math.floor(Date.now() / 1000);
    db.prepare("DELETE FROM oauth_nonces WHERE expires_at<=?").run(now);
    db.prepare("INSERT INTO oauth_nonces(nonce,expires_at) VALUES (?,?)").run(
      nonce,
      now + 600,
    );
    res.json({ clientId, nonce });
  });
  app.post("/api/auth/google", limiter, async (req, res, next) => {
    try {
      const clientId = process.env.GOOGLE_CLIENT_ID;
      if (!clientId)
        return res
          .status(503)
          .json({ error: "Google sign-in is not configured" });
      const d = z
        .object({
          credential: z.string().min(10).max(12000),
          nonce: z.string().uuid(),
        })
        .parse(req.body);
      const n = db
        .prepare("DELETE FROM oauth_nonces WHERE nonce=? AND expires_at>?")
        .run(d.nonce, Math.floor(Date.now() / 1000));
      if (!n.changes)
        return res
          .status(400)
          .json({ error: "Sign-in expired. Reload and try again." });
      let claims;
      try {
        claims = (
          await new OAuth2Client(clientId).verifyIdToken({
            idToken: d.credential,
            audience: clientId,
          })
        ).getPayload();
      } catch {
        return res
          .status(401)
          .json({ error: "Google could not verify your identity" });
      }
      if (
        !claims?.email_verified ||
        claims.nonce !== d.nonce ||
        !claims.sub ||
        !claims.email
      )
        return res
          .status(401)
          .json({ error: "Google identity could not be confirmed" });
      let user = db
        .prepare(
          "SELECT u.* FROM google_identities g JOIN users u ON u.id=g.user_id WHERE g.google_sub=?",
        )
        .get(claims.sub);
      if (!user) {
        const email = claims.email.toLowerCase();
        if (db.prepare("SELECT 1 FROM users WHERE email=?").get(email))
          return res
            .status(409)
            .json({
              error:
                "This email is already registered. Sign in with your password.",
            });
        user = db.transaction(() => {
          const result = db
            .prepare(
              "INSERT INTO users(name,email,password_hash) VALUES (?,?,?)",
            )
            .run(
              String(claims.name || email.split("@")[0]).slice(0, 50),
              email,
              bcrypt.hashSync(randomUUID() + randomUUID(), 12),
            );
          db.prepare(
            "INSERT INTO google_identities(google_sub,user_id) VALUES (?,?)",
          ).run(claims.sub, result.lastInsertRowid);
          seedCategories(db, result.lastInsertRowid);
          return db
            .prepare("SELECT * FROM users WHERE id=?")
            .get(result.lastInsertRowid);
        })();
      }
      if (!user.active)
        return res.status(403).json({ error: "Account unavailable" });
      db.prepare("INSERT INTO sessions_audit(user_id,action) VALUES (?,?)").run(
        user.id,
        "google_login",
      );
      res.json({ user: publicUser(user), token: sign(user, false) });
    } catch (e) {
      next(e);
    }
  });
  app.patch(
    "/api/auth/password",
    auth,
    limiter,
    safe((req, res) => {
      const d = z
        .object({
          currentPassword: z.string().max(128),
          newPassword: z
            .string()
            .min(12)
            .refine(
              validPassword,
              "Use 12 or more characters, up to 72 UTF-8 bytes",
            ),
        })
        .parse(req.body);
      const row = db
        .prepare("SELECT password_hash FROM users WHERE id=?")
        .get(req.user.id);
      if (!bcrypt.compareSync(d.currentPassword, row.password_hash))
        return res.status(400).json({ error: "Current password is incorrect" });
      if (d.currentPassword === d.newPassword)
        return res
          .status(400)
          .json({ error: "Choose a different new password" });
      db.transaction(() => {
        db.prepare("UPDATE users SET password_hash=? WHERE id=?").run(
          bcrypt.hashSync(d.newPassword, 12),
          req.user.id,
        );
        db.prepare("DELETE FROM auth_sessions WHERE user_id=? AND id<>?").run(
          req.user.id,
          req.sessionId,
        );
      })();
      res.json({ ok: true });
    }),
  );
  app.get("/api/auth/me", auth, (req, res) =>
    res.json({ user: publicUser(req.user) }),
  );
  app.patch(
    "/api/auth/me",
    auth,
    safe((req, res) => {
      const d = z
        .object({ name: z.string().trim().min(2).max(50) })
        .parse(req.body);
      db.transaction(() => {
        db.prepare("UPDATE users SET name=? WHERE id=?").run(
          d.name,
          req.user.id,
        );
        db.prepare(
          "INSERT INTO sessions_audit(user_id,action) VALUES (?,?)",
        ).run(req.user.id, "profile_update");
      })();
      res.json({
        user: publicUser(
          db
            .prepare("SELECT id,name,email,role FROM users WHERE id=?")
            .get(req.user.id),
        ),
      });
    }),
  );
  app.post("/api/auth/logout", auth, (req, res) => {
    db.prepare("DELETE FROM auth_sessions WHERE id=?").run(req.sessionId);
    db.prepare("INSERT INTO sessions_audit(user_id,action) VALUES (?,?)").run(
      req.user.id,
      "logout",
    );
    res.json({ ok: true });
  });
}
