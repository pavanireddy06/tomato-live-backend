import "dotenv/config";
import cors from "cors";
import express from "express";
import morgan from "morgan";
import path from "path";
import { fileURLToPath } from "url";
import { connectDB } from "./config/db.js";
import authRoutes from "./routes/auth.js";
import couponRoutes from "./routes/coupons.js";
import foodRoutes from "./routes/foods.js";
import orderRoutes from "./routes/orders.js";
import paymentRoutes from "./routes/payments.js";
import tomatoRoutes from "./routes/tomato.js";

const app = express();
const port = process.env.PORT || 5000;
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

app.use("/api/auth", authRoutes);
app.use("/api/foods", foodRoutes);
app.use("/api/coupons", couponRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api", tomatoRoutes);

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
  res.status(500).json({ success: false, message: "Server error" });
});

const start = async () => {
  if (process.env.TOMATO_DEMO === "true") {
    app.listen(port, () => console.log(`Tomato Live API running on port ${port}`));
    return;
  }
  await connectDB();
    app.listen(port, () => console.log(`Server running on port ${port}`));
};
if (!process.env.VERCEL) {
  start().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}

export default app;
