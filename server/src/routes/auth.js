import express from "express";
import crypto from "crypto";
import User from "../models/User.js";
import { protect } from "../middleware/auth.js";
import { signToken } from "../utils/token.js";

const router = express.Router();

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone || "",
    address: user.address || {},
    emailVerified: Boolean(user.emailVerified)
  };
}

router.post("/register", async (req, res) => {
  try {
    const { name, email, password, role = "user" } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: "Name, email and password are required" });
    }

    if (password.length < 6) {
      return res.status(400).json({ success: false, message: "Password must be at least 6 characters" });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ success: false, message: "Email is already registered" });
    }

    if (!["user", "admin"].includes(role)) {
      return res.status(400).json({ success: false, message: "Invalid role" });
    }

    const user = await User.create({
      name,
      email,
      password,
      role,
      emailVerificationToken: crypto.randomBytes(20).toString("hex")
    });
    res.status(201).json({
      success: true,
      message: "Registration successful",
      user: publicUser(user),
      token: signToken(user)
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: "Email and password are required" });
    }

    const user = await User.findOne({ email }).select("+password");
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: "Invalid email or password" });
    }

    res.json({
      success: true,
      message: "Login successful",
      user: publicUser(user),
      token: signToken(user)
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.get("/me", protect, (req, res) => {
  res.json({ success: true, user: publicUser(req.user) });
});

router.put("/profile", protect, async (req, res) => {
  try {
    const { name, phone, address } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        ...(name ? { name } : {}),
        phone: phone || "",
        address: {
          line1: address?.line1 || "",
          city: address?.city || "",
          state: address?.state || "",
          pincode: address?.pincode || ""
        }
      },
      { new: true, runValidators: true }
    );

    res.json({ success: true, message: "Profile updated", user: publicUser(user) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post("/verify-email", protect, async (req, res) => {
  try {
    req.user.emailVerified = true;
    req.user.emailVerificationToken = "";
    await req.user.save();
    res.json({ success: true, message: "Email verified", user: publicUser(req.user) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
