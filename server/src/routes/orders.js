import { Router } from "express";
import Order, { ORDER_STATUSES } from "../models/Order.js";
import Product from "../models/Product.js";
import { orderMatch, parseFilters } from "./filters.js";

const router = Router();

// GET /api/orders?page=1&limit=10&status=delivered&search=ORD-1001 (+ the usual date filters)
router.get("/", async (req, res, next) => {
  try {
    const f = parseFilters(req.query);
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);

    const match = orderMatch(f, { validOnly: false });
    if (ORDER_STATUSES.includes(req.query.status)) match.status = req.query.status;
    if (req.query.search) {
      const s = String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      match.orderNumber = { $regex: s, $options: "i" };
    }

    const [orders, total] = await Promise.all([
      Order.find(match)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate("customer", "name city")
        .lean(),
      Order.countDocuments(match),
    ]);

    res.json({ orders, page, limit, total, pages: Math.ceil(total / limit) });
  } catch (err) {
    next(err);
  }
});

// filter options for the dashboard dropdowns
router.get("/meta", async (_req, res, next) => {
  try {
    const [categories, regions, range] = await Promise.all([
      Product.distinct("category"),
      Order.distinct("region"),
      Order.aggregate([{ $group: { _id: null, min: { $min: "$createdAt" }, max: { $max: "$createdAt" } } }]),
    ]);
    res.json({
      categories: categories.sort(),
      regions: regions.sort(),
      statuses: ORDER_STATUSES,
      dataRange: range[0] ? { from: range[0].min, to: range[0].max } : null,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
