import express from "express";
import { protect, requireAdmin } from "../middleware/auth.js";
import Coupon from "../models/Coupon.js";
import Order from "../models/Order.js";

const router = express.Router();

async function getDiscount(code, subtotal) {
  if (!code) return 0;
  const coupon = await Coupon.findOne({ code: String(code).toUpperCase(), active: true });
  return coupon ? Math.round((subtotal * coupon.discountPercent) / 100) : 0;
}

router.post("/", protect, async (req, res) => {
  try {
    const { items = [], deliveryAddress, paymentProvider = "cod", couponCode = "" } = req.body;
    if (!items.length) return res.status(400).json({ success: false, message: "Cart is empty" });
    if (!deliveryAddress?.line1 || !deliveryAddress?.city || !deliveryAddress?.state || !deliveryAddress?.pincode) {
      return res.status(400).json({ success: false, message: "Complete delivery address is required" });
    }

    const subtotal = items.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
    const discount = await getDiscount(couponCode, subtotal);
    const total = Math.max(subtotal - discount, 0);
    const order = await Order.create({
      user: req.user._id,
      items: items.map((item) => ({
        food: item._id?.startsWith?.("demo-") ? undefined : item._id,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        image: item.image
      })),
      deliveryAddress,
      paymentProvider,
      paymentStatus: paymentProvider === "cod" ? "pending" : "paid",
      couponCode: couponCode ? String(couponCode).toUpperCase() : "",
      subtotal,
      discount,
      total
    });

    res.status(201).json({ success: true, message: "Order placed", order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.get("/my", protect, async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json({ success: true, orders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.get("/", protect, requireAdmin, async (req, res) => {
  try {
    const orders = await Order.find().populate("user", "name email").sort({ createdAt: -1 });
    res.json({ success: true, orders });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.put("/:id/status", protect, requireAdmin, async (req, res) => {
  try {
    const order = await Order.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true, runValidators: true });
    if (!order) return res.status(404).json({ success: false, message: "Order not found" });
    res.json({ success: true, message: "Order status updated", order });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
