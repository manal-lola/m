import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { ZodError } from "zod";
export function sessionMiddleware(db, secret) {
  const auth = (req, res, next) => {
    try {
      const token = req.headers.authorization?.replace(/^Bearer /, "");
      if (!token)
        return res.status(401).json({ error: "Authentication required" });
      const payload = jwt.verify(token, secret, { algorithms: ["HS256"] });
      const user = db
        .prepare("SELECT id,name,email,role,active FROM users WHERE id=?")
        .get(payload.sub);
      if (!user || !user.active)
        return res.status(401).json({ error: "Account unavailable" });
      if (
        !payload.jti ||
        !db
          .prepare(
            "SELECT 1 FROM auth_sessions WHERE id=? AND user_id=? AND expires_at>?",
          )
          .get(payload.jti, user.id, Math.floor(Date.now() / 1000))
      )
        return res.status(401).json({ error: "Session ended" });
      req.sessionId = payload.jti;
      req.user = user;
      next();
    } catch {
      return res.status(401).json({ error: "Invalid or expired session" });
    }
  };
  const admin = (req, res, next) =>
    req.user.role === "admin"
      ? next()
      : res.status(403).json({ error: "Admin access only" });
  const sign = (user, remember = false) => {
    const jti = randomUUID();
    const expires =
      Math.floor(Date.now() / 1000) + (remember ? 2592000 : 43200);
    db.prepare("DELETE FROM auth_sessions WHERE expires_at<=?").run(
      Math.floor(Date.now() / 1000),
    );
    db.prepare(
      "INSERT INTO auth_sessions(id,user_id,expires_at) VALUES (?,?,?)",
    ).run(jti, user.id, expires);
    return jwt.sign({ role: user.role }, secret, {
      subject: String(user.id),
      jwtid: jti,
      expiresIn: remember ? "30d" : "12h",
      algorithm: "HS256",
    });
  };
  return { auth, admin, sign };
}
export const safe = (fn) => (req, res, next) => {
  try {
    fn(req, res, next);
  } catch (e) {
    next(e);
  }
};
export const id = (req) => {
  const n = Number(req.params.id);
  if (!Number.isSafeInteger(n) || n < 1) throw new Error("Invalid ID");
  return n;
};
export function errors(app) {
  app.use((_req, res) => res.status(404).json({ error: "Route not found" }));
  app.use((err, req, res, next) => {
    if (err.httpStatus)
      return res.status(err.httpStatus).json({ error: err.message });
    if (err.type === "entity.parse.failed")
      return res.status(400).json({ error: "Malformed JSON" });
    if (err.type === "entity.too.large")
      return res.status(413).json({ error: "Request too large" });
    if (err instanceof ZodError)
      return res
        .status(400)
        .json({ error: err.issues.map((x) => x.message).join(", ") });
    if (err.code?.startsWith("SQLITE_CONSTRAINT"))
      return res
        .status(409)
        .json({ error: "This record already exists or has invalid data" });
    if (
      err.message === "Invalid ID" ||
      err.message?.startsWith("Category does not")
    )
      return res.status(400).json({ error: err.message });
    console.error(err);
    res.status(500).json({ error: "Unexpected server error" });
  });
}
