import express from "express";
import cors from "cors";
import helmet from "helmet";
import { createRecordService } from "./services/records.js";
export { money } from "./validation.js";
import { sessionMiddleware, errors } from "./middleware/http.js";
import { authRoutes } from "./routes/auth.js";
import { financeRoutes } from "./routes/finance.js";
import { adminRoutes } from "./routes/admin.js";
export function createApp(db, secret = process.env.JWT_SECRET) {
  if (!secret || secret.length < 32)
    throw new Error("JWT_SECRET must be at least 32 characters");
  const app = express();
  const records = createRecordService(db);
  // Single response contract for every JSON response. DELETE success remains HTTP 204.
  app.use((req, res, next) => {
    const json = res.json.bind(res);
    res.json = (body) =>
      res.statusCode < 400
        ? json({ code: 0, message: "ok", data: body })
        : json({
            code: res.statusCode * 100,
            message: body?.error || "Request failed",
            data: null,
          });
    next();
  });
  app.use(helmet());
  app.use(
    cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:5173" }),
  );
  app.use(express.json({ limit: "64kb" }));
  app.get("/api/health", (_q, r) => r.json({ ok: true }));
  const context = { db, records, ...sessionMiddleware(db, secret) };
  authRoutes(app, context);
  financeRoutes(app, context);
  adminRoutes(app, context);
  errors(app);
  return app;
}
