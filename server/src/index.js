import "dotenv/config";
import cors from "cors";
import express from "express";
import morgan from "morgan";
import path from "path";
import { fileURLToPath } from "url";
import authRoutes from "./routes/auth.js";
import couponRoutes from "./routes/coupons.js";
import foodRoutes from "./routes/foods.js";
import orderRoutes from "./routes/orders.js";
import paymentRoutes from "./routes/payments.js";
import tomatoRoutes from "./routes/tomato.js";
import { openApi } from "./openapi.js";

const app = express();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(cors({ origin: process.env.CLIENT_URL || true, credentials: true }));
app.use(express.json({
  verify(req, res, buffer) {
    if (req.path === "/api/payments/webhook") req.rawBody = Buffer.from(buffer);
  }
}));
app.use(morgan("dev"));

app.get("/api/health", (req, res) => {
  res.json({ success: true, status: "ok" });
});
app.get("/openapi.json", (req, res) => res.json(openApi));
app.get("/api/openapi.json", (req, res) => res.json(openApi));
app.get("/docs", (req, res) => res.sendFile(path.resolve(__dirname, "docs.html")));
app.get("/api/docs", (req, res) => res.sendFile(path.resolve(__dirname, "docs.html")));

// The challenge contract reuses /api/orders and /api/payments/webhook, so it
// must be mounted before the legacy food-delivery routes.
app.use("/api", tomatoRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/foods", foodRoutes);
app.use("/api/coupons", couponRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payments", paymentRoutes);

const clientDist = path.resolve(__dirname, "../../client/dist");
app.use(express.static(clientDist));
app.get(/.*/, (req, res) => {
  if (req.path.startsWith("/api")) {
    return res.status(404).json({ success: false, message: "API route not found" });
  }

  res.sendFile(path.join(clientDist, "index.html"));
});

app.use((err, req, res, next) => {
  console.error(err);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({ error: status === 400 ? "invalid_request" : "internal_error", message: status === 400 ? "Request body is invalid" : "Server error" });
});

export default app;
