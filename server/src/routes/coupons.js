import express from "express";
import { protect, requireAdmin } from "../middleware/auth.js";
import Coupon from "../models/Coupon.js";

const router = express.Router();

router.post("/", protect, requireAdmin, async (req, res) => {
  try {
    const { code, discountPercent } = req.body;
    if (!code || !discountPercent) {
      return res.status(400).json({ success: false, message: "Code and discount percent are required" });
    }

    const coupon = await Coupon.findOneAndUpdate(
      { code: code.toUpperCase() },
      { code: code.toUpperCase(), discountPercent, active: true },
      { upsert: true, new: true, runValidators: true }
    );

    res.status(201).json({ success: true, message: "Coupon saved", coupon });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post("/validate", protect, async (req, res) => {
  try {
    const { code, subtotal = 0 } = req.body;
    const coupon = await Coupon.findOne({ code: String(code || "").toUpperCase(), active: true });
    if (!coupon) return res.status(404).json({ success: false, message: "Invalid coupon" });

    const discount = Math.round((Number(subtotal) * coupon.discountPercent) / 100);
    res.json({ success: true, message: "Coupon applied", coupon, discount });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
