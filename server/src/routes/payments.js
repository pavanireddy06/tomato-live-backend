import express from "express";
import { protect } from "../middleware/auth.js";

const router = express.Router();

router.post("/intent", protect, (req, res) => {
  const { provider = "stripe", amount = 0 } = req.body;
  const configured = provider === "razorpay" ? Boolean(process.env.RAZORPAY_KEY_ID) : Boolean(process.env.STRIPE_SECRET_KEY);

  res.json({
    success: true,
    provider,
    configured,
    clientSecret: configured ? `${provider}_client_secret_placeholder` : "demo_payment_intent",
    amount,
    message: configured
      ? `${provider} payment intent prepared`
      : `${provider} keys are not configured, using demo payment mode`
  });
});

export default router;
