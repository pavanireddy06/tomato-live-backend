import express from "express";
import mongoose from "mongoose";
import { protect } from "../middleware/auth.js";
import Food from "../models/Food.js";

const router = express.Router();

function validateFood(body) {
  const { name, description, price, category, image } = body;

  if (!name || !description || price === undefined || !category || !image) {
    return "Name, description, price, category and image are required";
  }

  if (Number.isNaN(Number(price)) || Number(price) < 0) {
    return "Price must be a valid positive number";
  }

  return "";
}

router.post("/", protect, async (req, res) => {
  try {
    const error = validateFood(req.body);
    if (error) return res.status(400).json({ success: false, message: error });

    const food = await Food.create({ ...req.body, price: Number(req.body.price) });
    res.status(201).json({ success: true, message: "Food item added", food });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.get("/", async (req, res) => {
  try {
    const foods = await Food.find().sort({ createdAt: -1 });
    res.json({ success: true, foods });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.get("/:id", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid food ID" });
    }

    const food = await Food.findById(req.params.id);
    if (!food) return res.status(404).json({ success: false, message: "Food item not found" });

    res.json({ success: true, food });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.put("/:id", protect, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid food ID" });
    }

    const error = validateFood(req.body);
    if (error) return res.status(400).json({ success: false, message: error });

    const food = await Food.findByIdAndUpdate(
      req.params.id,
      { ...req.body, price: Number(req.body.price) },
      { new: true, runValidators: true }
    );

    if (!food) return res.status(404).json({ success: false, message: "Food item not found" });
    res.json({ success: true, message: "Food item updated", food });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.delete("/:id", protect, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid food ID" });
    }

    const food = await Food.findByIdAndDelete(req.params.id);
    if (!food) return res.status(404).json({ success: false, message: "Food item not found" });

    res.json({ success: true, message: "Food item deleted" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
