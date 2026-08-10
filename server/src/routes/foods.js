import express from "express";
import mongoose from "mongoose";
import { protect, requireAdmin } from "../middleware/auth.js";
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

router.post("/", protect, requireAdmin, async (req, res) => {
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
    const { search = "", category = "" } = req.query;
    const query = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } }
      ];
    }

    if (category) query.category = category;

    const foods = await Food.find(query).sort({ createdAt: -1 });
    const categories = await Food.distinct("category");
    res.json({ success: true, foods, categories });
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

router.put("/:id", protect, requireAdmin, async (req, res) => {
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

router.delete("/:id", protect, requireAdmin, async (req, res) => {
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

router.post("/:id/reviews", protect, async (req, res) => {
  try {
    const { rating, comment = "" } = req.body;
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid food ID" });
    }

    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ success: false, message: "Rating must be between 1 and 5" });
    }

    const food = await Food.findById(req.params.id);
    if (!food) return res.status(404).json({ success: false, message: "Food item not found" });

    food.reviews = food.reviews.filter((review) => review.user.toString() !== req.user._id.toString());
    food.reviews.push({ user: req.user._id, name: req.user.name, rating: Number(rating), comment });
    food.reviewCount = food.reviews.length;
    food.averageRating = food.reviews.reduce((sum, review) => sum + review.rating, 0) / food.reviewCount;
    await food.save();

    res.status(201).json({ success: true, message: "Review saved", food });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
